export class DurableRoomState {
  constructor(storage, clock = () => Date.now()) {
    if (!storage || typeof storage.get !== "function" || typeof storage.put !== "function") throw new TypeError("Durable Object storage is required");
    this.storage = storage; this.clock = clock;
  }
  initial() { return { version: 1, revision: 0, peerIds: [], lastActivityAt: this.clock(), messageCount: 0 }; }
  async mutate(update) {
    const apply = async store => {
      let state = await store.get("qubira_room_state");
      if (!state || state.version !== 1 || !Array.isArray(state.peerIds)) state = this.initial();
      const next = (await update({ ...state, peerIds: [...state.peerIds] })) || state;
      next.revision = (state.revision || 0) + 1;
      next.lastActivityAt = this.clock();
      await store.put("qubira_room_state", next);
      return { ...next, peerIds: [...next.peerIds] };
    };
    if (typeof this.storage.transaction === "function") return this.storage.transaction(tx => apply(tx));
    return apply(this.storage);
  }
  async recordActivity() { return this.mutate(state => { state.messageCount += 1; return state; }); }
  async join(peerId) {
    if (typeof peerId !== "string" || !/^[a-zA-Z0-9._:-]{1,80}$/.test(peerId)) throw new TypeError("invalid peer id");
    return this.mutate(state => {
      if (!state.peerIds.includes(peerId)) {
        if (state.peerIds.length >= 128) throw new RangeError("room peer limit reached");
        state.peerIds.push(peerId);
      }
      return state;
    });
  }
  async leave(peerId) { return this.mutate(state => { state.peerIds = state.peerIds.filter(id => id !== peerId); return state; }); }
  async snapshot() {
    let state = await this.storage.get("qubira_room_state");
    if (!state || state.version !== 1 || !Array.isArray(state.peerIds)) state = this.initial();
    return { ...state, peerIds: [...state.peerIds] };
  }
}
