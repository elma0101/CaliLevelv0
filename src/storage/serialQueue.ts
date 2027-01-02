/** Runs tasks one after the other, in the order of the calls. */
export class SerialQueue {
  private last: Promise<unknown> = Promise.resolve();

  /** A failure reaches the caller of this task, and does not stop the next ones. */
  run<T>(task: () => Promise<T>): Promise<T> {
    const result = this.last.then(task);
    this.last = result.then(
      () => undefined,
      () => undefined, // reported through `result`
    );
    return result;
  }
}
