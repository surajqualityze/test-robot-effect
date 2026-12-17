// A subdivided cube maps to a sphere. Duplicate the zero meridians
// to span flat faces and cylindrical edges between corner octants.
export function roundedBox(steps = 6, split = false) {
  const vertices: number[] = [],
    indices: number[] = [];
  const row = 2 * (steps + 1) + Number(split);
  for (let axis = 0; axis < 3; axis++)
    for (const side of [-1, 1]) {
      const start = vertices.length / 6;
      for (let i = 0; i < row; i++)
        for (let j = 0; j < row; j++) {
          const n = [0, 0, 0],
            s = [0, 0, 0];
          n[axis] = s[axis] = side;
          for (const [k, t] of [
            [(axis + 1) % 3, i],
            [(axis + 2) % 3, j],
          ]) {
            if (split && t === steps + 1) continue;
            s[k] = t <= steps ? -1 : 1;
            n[k] = Math.tan(
              ((t - steps - (t > steps ? (split ? 2 : 1) : 0)) * Math.PI) /
                (4 * steps),
            );
          }
          const length = Math.hypot(...n);
          vertices.push(...n.map((v) => v / length), ...s);
          if (i && j) {
            const a = start + i * row + j;
            indices.push(a - row - 1, a - row, a, a - row - 1, a, a - 1);
          }
        }
    }
  return {
    vertices: new Float32Array(vertices),
    indices: new Uint16Array(indices),
  };
}

// Revolve a rear-to-front profile. Store the unit position in the
// corner attribute and its outward normal in the normal attribute.
export function oval(glass = false) {
  const profile: number[][] = [];
  if (!glass) {
    for (let i = 0; i <= 34; i++) {
      const angle = -Math.PI / 2 + (i * (Math.PI / 2 + 0.55)) / 34;
      profile.push([Math.cos(angle), Math.sin(angle)]);
    }
    // roll the front lip inward into the display recess

    profile.push(
      [0.839, 0.542],
      [0.828, 0.551],
      [0.818, 0.554],
      [0.811, 0.55],
      [0.806, 0.536],
      [0.806, 0.517],
    );
  } else {
    for (let i = 0; i <= 20; i++) {
      const r = 0.812 * (1 - i / 20);
      profile.push([r, 0.683 - 0.25 * r * r]);
    }
  }
  const vertices: number[] = [],
    indices: number[] = [],
    steps = 128;
  profile.forEach(([r, z], i) => {
    const [a, b] = profile[Math.max(0, i - 1)],
      [c, d] = profile[Math.min(i + 1, profile.length - 1)];
    const length = Math.hypot(d - b, a - c);
    for (let j = 0; j < steps; j++) {
      const t = (2 * Math.PI * j) / steps,
        x = Math.cos(t),
        y = Math.sin(t);
      vertices.push(
        (x * (d - b)) / length,
        (y * (d - b)) / length,
        (a - c) / length,
        r * x,
        r * y,
        z,
      );
      if (i) {
        const k = i * steps + j,
          l = i * steps + ((j + 1) % steps);
        indices.push(k - steps, l - steps, k, k, l - steps, l);
      }
    }
  });
  return {
    vertices: new Float32Array(vertices),
    indices: new Uint16Array(indices),
  };
}
