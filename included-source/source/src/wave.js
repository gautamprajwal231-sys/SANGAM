import * as T from 'three';

let pulse = 0;

export const surge = (strength) => { pulse = strength; };

export function startWave() {
  const canvas = document.getElementById('gl');
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, alpha: true });
  } catch {
    return;
  }

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(52, 1, .1, 100);
  camera.position.set(0, 2.6, 9);
  const geometry = new T.BufferGeometry();
  const columns = 121;
  const rows = 65;
  const positions = new Float32Array(columns * rows * 3);

  for (let column = 0; column < columns; column++) {
    for (let row = 0; row < rows; row++) {
      const index = (column * rows + row) * 3;
      positions[index] = (column - (columns - 1) / 2) * .25;
      positions[index + 2] = (row - (rows - 1) / 2) * .29;
    }
  }

  geometry.setAttribute('position', new T.BufferAttribute(positions, 3));
  const uniforms = {
    time: { value: 0 },
    pulse: { value: 0 },
    pixelRatio: { value: 1 },
    light: { value: 0 },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float time;
      uniform float pulse;
      uniform float pixelRatio;

      varying float palette;
      varying float visibility;

      void main() {
        vec3 point = position;
        float ripple = sin(point.x * .76 + time) * cos(point.z * .69 + time * .8);
        point.y = -1.65 + ripple * (.31 + pulse * .42);
        vec4 view = modelViewMatrix * vec4(point, 1.0);

        palette = smoothstep(-11.0, 12.0, point.x + .42 * point.z);
        visibility = (1.0 - smoothstep(4.0, 18.0, -view.z)) * (1.0 + pulse * .48);
        gl_PointSize = clamp(38.0 / -view.z, 2.0, 13.0) * pixelRatio;
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: `
      uniform float light;

      varying float palette;
      varying float visibility;

      void main() {
        float radius = length(gl_PointCoord - .5);
        float core = 1.0 - smoothstep(.04, .23, radius);
        float bloom = exp(-radius * radius * 21.0) * (1.0 - smoothstep(.33, .5, radius));
        vec3 blue = mix(vec3(.27, .36, 1.0), vec3(.14, .11, .73), light);
        vec3 violet = mix(vec3(.63, .36, 1.0), vec3(.39, .17, .78), light);
        vec3 hue = mix(blue, violet, palette);
        gl_FragColor = vec4(hue, (core * .76 + bloom * .23) * visibility * mix(.65, .52, light));
      }
    `,
  });
  const grid = new T.Points(geometry, material);
  grid.frustumCulled = false;
  scene.add(grid);

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let pointer = 0;
  let frame = 0;
  let previousTime = null;

  const draw = (now) => {
    if (motion.matches) {
      uniforms.time.value = 0;
      uniforms.pulse.value = 0;
      camera.position.x = 0;
      pulse = 0;
    } else {
      const frames = previousTime === null ? 1 : Math.min((now - previousTime) / 16.67, 3);
      uniforms.time.value += (.012 + pulse * .065) * frames;
      uniforms.pulse.value = pulse;
      pulse *= Math.pow(.97, frames);
      camera.position.x += (pointer * 1.6 - camera.position.x) * Math.min(.04 * frames, 1);
    }
    previousTime = now;
    uniforms.light.value = document.documentElement.dataset.theme === 'light' ? 1 : 0;
    camera.lookAt(0, -.25, 0);
    renderer.render(scene, camera);
    frame = motion.matches ? 0 : requestAnimationFrame(draw);
  };

  const redraw = () => {
    cancelAnimationFrame(frame);
    previousTime = null;
    draw(performance.now());
  };

  const resize = () => {
    uniforms.pixelRatio.value = Math.min(devicePixelRatio, 2);
    renderer.setPixelRatio(uniforms.pixelRatio.value);
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    redraw();
  };

  addEventListener('resize', resize);
  addEventListener('pointermove', (event) => { pointer = event.clientX / innerWidth - .5; });
  motion.addEventListener('change', redraw);
  new MutationObserver(() => {
    if (motion.matches) redraw();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  resize();
}
