/** Orthographic half-extents preserve textile edges on narrow viewports. */
export function fabricFrame(aspect: number) {
  // Fit both axes, including the lower layer's displacement, rather than
  // narrowing the camera until it slices the left and right textile edges.
  const halfHeight = Math.max(3.65, 3.3 / aspect);
  return { halfHeight, halfWidth: halfHeight * aspect };
}
