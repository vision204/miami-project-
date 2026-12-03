export const FLARE_TIERS = [
  { cooldown: 11000, chance: .55 },
  { cooldown: 9500, chance: .65 },
  { cooldown: 8000, chance: .75 },
  { cooldown: 6500, chance: .85 },
];

export class FighterFlares {
  constructor(random = Math.random) {
    this.random = random;
    this.peers = new WeakMap();
  }

  state(peer) {
    if (!this.peers.has(peer)) this.peers.set(peer, { shots: new Map(), readyAt: 0 });
    return this.peers.get(peer);
  }

  launch(peer, id, target, now) {
    const { shots } = this.state(peer);
    for (const [key, shot] of shots) if (shot.expires <= now) shots.delete(key);
    if (shots.size < 48 && !shots.has(id)) shots.set(id, { target, expires: now + 14000 });
  }

  impact(peer, id) {
    const shot = this.peers.get(peer)?.shots.get(id);
    if (shot) shot.ended = true;
  }

  wasDiverted(peer, id, now) {
    const shot = this.peers.get(peer)?.shots.get(id);
    return !!shot?.diverted && now < shot.expires;
  }

  deploy(room, peer, tier, now) {
    const state = this.state(peer);
    const profile = FLARE_TIERS[tier];
    if (!profile || now < state.readyAt) return null;
    state.readyAt = now + profile.cooldown;
    const redirected = [];
    for (const attacker of room.values()) {
      const shots = this.peers.get(attacker)?.shots;
      if (!shots) continue;
      for (const [id, shot] of shots) {
        if (shot.target !== peer || shot.ended || shot.diverted || shot.expires <= now) continue;
        if (this.random() >= profile.chance) continue;
        shot.diverted = true;
        redirected.push([attacker.id, id]);
      }
    }
    return redirected;
  }
}
