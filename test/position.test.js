const EventEmitter = require('events').EventEmitter;
const Vec3 = require('vec3');
const positionPlugin = require('../src/plugins/position');

function makeMockPlayer(id, x, y, z) {
  const client = new EventEmitter();
  client.packets = [];
  client.write = function(name, params) {
    if (name === 'position_update') {
      const buf = Buffer.alloc(3);
      buf.writeInt8(params.change_in_x, 0);
      buf.writeInt8(params.change_in_y, 1);
      buf.writeInt8(params.change_in_z, 2);
    }
    client.packets.push({ name, params });
  };

  return {
    id,
    pos: new Vec3(x, y, z),
    yaw: 0,
    pitch: 0,
    _client: client
  };
}

describe('position_update int8 delta splitting', () => {
  it('splits positive flying delta 136 into int8-safe packets summing to 136', () => {
    const mover = makeMockPlayer(0, 32, 1088, 32);
    const observer = makeMockPlayer(1, 32, 1088, 32);
    const serv = { players: [mover, observer] };

    positionPlugin.player(mover, serv);
    mover._client.emit('position', { x: 32, y: 1088 + 136, z: 32, yaw: 10, pitch: 5 });

    const updates = observer._client.packets
      .filter(p => p.name === 'position_update')
      .map(p => p.params);

    expect(updates).toEqual([
      { player_id: 0, change_in_x: 0, change_in_y: 127, change_in_z: 0 },
      { player_id: 0, change_in_x: 0, change_in_y: 9, change_in_z: 0 }
    ]);
    expect(mover._client.packets).toEqual([]);
    expect(mover.pos).toEqual(new Vec3(32, 1224, 32));
  });

  it('splits large multi-axis positive and negative deltas accurately', () => {
    const mover = makeMockPlayer(2, 100, 500, 200);
    const observer = makeMockPlayer(3, 100, 500, 200);
    const serv = { players: [mover, observer] };

    positionPlugin.player(mover, serv);
    mover.positionUpdate(100 + 300, 500 - 260, 200 + 50);

    const updates = observer._client.packets
      .filter(p => p.name === 'position_update')
      .map(p => p.params);

    expect(updates.length).toBe(3);
    const sum = updates.reduce((acc, u) => ({
      x: acc.x + u.change_in_x,
      y: acc.y + u.change_in_y,
      z: acc.z + u.change_in_z
    }), { x: 0, y: 0, z: 0 });

    expect(sum).toEqual({ x: 300, y: -260, z: 50 });
    expect(mover.pos).toEqual(new Vec3(400, 240, 250));
  });

  it('emits a single zero-delta update when coordinates do not change', () => {
    const mover = makeMockPlayer(0, 32, 64, 32);
    const observer = makeMockPlayer(1, 32, 64, 32);
    const serv = { players: [mover, observer] };

    positionPlugin.player(mover, serv);
    mover.positionUpdate(32, 64, 32);

    expect(observer._client.packets).toEqual([
      {
        name: 'position_update',
        params: { player_id: 0, change_in_x: 0, change_in_y: 0, change_in_z: 0 }
      }
    ]);
  });
});
