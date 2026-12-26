/** Stand-ins for WebGL's objects. The number is what the native half knows each one by. */
export class GLObject {
  constructor(readonly id: number) {}
}

/** A uniform location. */
export class GLLocation {
  constructor(readonly id: number) {}
}
