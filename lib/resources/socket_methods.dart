import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:mp_tictactoe/provider/room_data_provider.dart';
import 'package:mp_tictactoe/resources/socket_client.dart';
import 'package:mp_tictactoe/screens/game_screen.dart';
import 'package:mp_tictactoe/utils/utils.dart';
import 'package:provider/provider.dart';
import 'package:socket_io_client/socket_io_client.dart';

class SocketMethods {
  final Socket _socketClient = SocketClient.instance.socket;

  final List<Function()> _subscriptions = [];

  Socket get socketClient => _socketClient;

  /// Adds a listener that [dispose] removes again.
  void _listen(String event, dynamic Function(dynamic) handler) {
    _subscriptions.add(_socketClient.on(event, handler));
  }

  /// Removes every listener this object added. Call it from the screen's dispose.
  void dispose() {
    for (final unsubscribe in _subscriptions) {
      unsubscribe();
    }
    _subscriptions.clear();
  }

  // EMITS
  void createRoom(BuildContext context, String nickname) {
    if (nickname.trim().isEmpty) {
      showSnackBar(context, 'Please enter a nickname.');
      return;
    }
    if (!_checkConnected(context)) return;
    _socketClient.emit('createRoom', {'nickname': nickname.trim()});
  }

  void joinRoom(BuildContext context, String nickname, String roomId) {
    if (nickname.trim().isEmpty || roomId.trim().isEmpty) {
      showSnackBar(context, 'Please enter a nickname and a room ID.');
      return;
    }
    if (!_checkConnected(context)) return;
    _socketClient.emit('joinRoom', {
      'nickname': nickname.trim(),
      'roomId': roomId.trim(),
    });
  }

  /// Sends a move encrypted with AES-256-CBC + HMAC (see secure_channel.dart).
  void tapGrid(int index, String roomId, List<String> displayElements) {
    final channel = moveChannel;
    if (channel == null || displayElements[index] != '') return;
    final move = {'index': index, 'roomId': roomId};
    final message = channel.encrypt(move);
    debugPrint('[secure] Sending move');
    debugPrint('   plain text : ${jsonEncode(move)}');
    debugPrint('   cipher text: ${message['data']}');
    _socketClient.emit('tap', message);
  }

  void leaveRoom() {
    _socketClient.emit('leaveRoom');
  }

  bool _checkConnected(BuildContext context) {
    if (moveChannel == null) {
      showSnackBar(
        context,
        'Encryption key missing. See the README to set it.',
      );
      return false;
    }
    if (_socketClient.connected) return true;
    showSnackBar(
      context,
      'Not connected to the game server yet. Please try again in a moment.',
    );
    return false;
  }

  // LISTENERS
  // Each screen adds its listeners in initState and removes them in dispose
  // (see [dispose]), so handlers never pile up or run on a closed screen.
  void createRoomSuccessListener(BuildContext context) {
    _listen('createRoomSuccess', (room) {
      if (!context.mounted) return;
      Provider.of<RoomDataProvider>(
        context,
        listen: false,
      ).updateRoomData(room);
      Navigator.pushReplacementNamed(context, GameScreen.routeName);
    });
  }

  void joinRoomSuccessListener(BuildContext context) {
    _listen('joinRoomSuccess', (room) {
      if (!context.mounted) return;
      Provider.of<RoomDataProvider>(
        context,
        listen: false,
      ).updateRoomData(room);
      Navigator.pushReplacementNamed(context, GameScreen.routeName);
    });
  }

  void errorOccuredListener(BuildContext context) {
    _listen('errorOccurred', (data) {
      if (!context.mounted) return;
      showSnackBar(context, data.toString());
    });
  }

  void updateRoomListener(BuildContext context) {
    _listen('updateRoom', (data) {
      if (!context.mounted) return;
      Provider.of<RoomDataProvider>(
        context,
        listen: false,
      ).updateRoomData(data);
    });
  }

  void tappedListener(BuildContext context) {
    _listen('tapped', (message) {
      if (!context.mounted) return;
      final dynamic move;
      try {
        move = moveChannel!.decrypt(message);
      } catch (e) {
        debugPrint('[secure] Ignored a move that failed to decrypt: $e');
        return;
      }
      debugPrint('[secure] Move received');
      debugPrint('   cipher text: ${message['data']}');
      debugPrint(
        '   decrypted  : ${jsonEncode({'index': move['index'], 'choice': move['choice']})}',
      );
      Provider.of<RoomDataProvider>(
        context,
        listen: false,
      ).updateRoomData(move['room']);
    });
  }

  void roundOverListener(BuildContext context) {
    _listen('roundOver', (data) async {
      if (!context.mounted) return;
      final winner = data['winner'];
      // Leave the finished board on screen for a moment before clearing it.
      await Future.delayed(const Duration(milliseconds: 600));
      if (!context.mounted) return;
      final provider = Provider.of<RoomDataProvider>(context, listen: false);
      // A move of the next round may already have arrived; don't overwrite it.
      if (provider.currentRound < data['room']['currentRound']) {
        provider.updateRoomData(data['room']);
      }
      showGameDialog(context, winner == null ? 'Draw!' : '$winner won!');
    });
  }

  void endGameListener(BuildContext context) {
    _listen('endGame', (data) async {
      if (!context.mounted) return;
      final winner = data['winner']['nickname'];
      await Future.delayed(const Duration(milliseconds: 600));
      if (!context.mounted) return;
      showEndDialog(context, '$winner won the game!');
    });
  }

  void opponentLeftListener(BuildContext context) {
    _listen('opponentLeft', (message) {
      if (!context.mounted) return;
      showEndDialog(context, message.toString());
    });
  }
}
