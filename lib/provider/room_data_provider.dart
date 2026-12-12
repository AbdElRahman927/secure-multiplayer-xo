import 'package:flutter/material.dart';
import 'package:mp_tictactoe/models/move.dart';
import 'package:mp_tictactoe/models/player.dart';

/// Holds the room as the server last sent it. The server owns the game
/// (board, turns, points), so the app only mirrors what it receives.
class RoomDataProvider extends ChangeNotifier {
  Map<String, dynamic> _roomData = {};
  List<String> _displayElements = List.filled(9, '');
  Player _player1 = _emptyPlayer('X');
  Player _player2 = _emptyPlayer('O');

  static Player _emptyPlayer(String type) =>
      Player(nickname: '', socketID: '', points: 0, playerType: type);

  Map<String, dynamic> get roomData => _roomData;
  List<String> get displayElements => _displayElements;
  Player get player1 => _player1;
  Player get player2 => _player2;
  Map<String, dynamic>? _queuedRound;

  void updateRoomData(Map<String, dynamic> data) {
    _roomData = data;
    final board = data['board'];
    if (board is List && board.length == 9) {
      _displayElements = board.map((cell) => cell.toString()).toList();
    }
    final players = data['players'];
    if (players is List) {
      _player1 =
          players.isNotEmpty ? Player.fromMap(players[0]) : _emptyPlayer('X');
      _player2 =
          players.length > 1 ? Player.fromMap(players[1]) : _emptyPlayer('O');
    }
    notifyListeners();
  }

  /// Places a move the server confirmed, and passes the turn to the other player.
  void applyMove(Move move) {
    // A move of the next round can arrive before its new board is shown.
    startQueuedRound();
    _displayElements[move.index] = move.letter;
    final players = _roomData['players'];
    if (players is List && players.length > 1) {
      final nextIndex = move.playerNumber == 1 ? 1 : 0;
      _roomData = {
        ..._roomData,
        'turn': players[nextIndex],
        'turnIndex': nextIndex,
      };
    }
    notifyListeners();
  }

  /// Keeps the next round's room until the finished board has been seen.
  void queueNextRound(Map<String, dynamic> room) {
    _queuedRound = room;
  }

  void startQueuedRound() {
    final room = _queuedRound;
    if (room == null) return;
    _queuedRound = null;
    updateRoomData(room);
  }
}
