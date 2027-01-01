const MIN_POSITION_DELTA = -128;
const MAX_POSITION_DELTA = 127;

function splitPositionDeltas(dx, dy, dz) {
  const steps = [];
  let remX = Math.trunc(dx);
  let remY = Math.trunc(dy);
  let remZ = Math.trunc(dz);

  if (remX === 0 && remY === 0 && remZ === 0) {
    return [{ change_in_x: 0, change_in_y: 0, change_in_z: 0 }];
  }

  while (remX !== 0 || remY !== 0 || remZ !== 0) {
    const stepX = Math.max(MIN_POSITION_DELTA, Math.min(MAX_POSITION_DELTA, remX));
    const stepY = Math.max(MIN_POSITION_DELTA, Math.min(MAX_POSITION_DELTA, remY));
    const stepZ = Math.max(MIN_POSITION_DELTA, Math.min(MAX_POSITION_DELTA, remZ));
    steps.push({
      change_in_x: stepX,
      change_in_y: stepY,
      change_in_z: stepZ
    });
    remX -= stepX;
    remY -= stepY;
    remZ -= stepZ;
  }

  return steps;
}

module.exports.splitPositionDeltas = splitPositionDeltas;

module.exports.player = function(player, serv) {
  player._client.on('position', function(packet) {
    player.positionUpdate(packet.x, packet.y, packet.z);
    player.orientationUpdate(packet.yaw, packet.pitch);
  });

  player.positionUpdate = function(x, y, z) {
    const steps = splitPositionDeltas(
      x - player.pos.x,
      y - player.pos.y,
      z - player.pos.z
    );

    serv.players.forEach(function(_player) {
      if(_player.id != player.id) {
        steps.forEach(function(step) {
          _player._client.write('position_update', {
            player_id: player.id,
            change_in_x: step.change_in_x,
            change_in_y: step.change_in_y,
            change_in_z: step.change_in_z,
          });
        });
      }
    });

    player.pos.x = x;
    player.pos.y = y;
    player.pos.z = z;
  };

  player.orientationUpdate = function(yaw, pitch) {
    serv.players.forEach(function(_player) {
      if(_player.id != player.id) {
        _player._client.write('orientation_update', {
          player_id: player.id,
          yaw: yaw,
          pitch: pitch
        });
      }
    });

    player.yaw = yaw;
    player.pitch = pitch;
  };

  player.setPosition = function(x, y, z, yaw, pitch) {
    player._client.write('player_teleport', {
      player_id: -1,
      x: user.pos.x,
      y: user.pos.y,
      z: user.pos.z,
      yaw: user.yaw,
      pitch: user.pitch
    });

    player.pos.x = x;
    player.pos.y = y;
    player.pos.z = z;
    player.yaw = yaw;
    player.pitch = pitch;
  };
};
