import 'package:flutter/material.dart';
import 'package:mp_tictactoe/provider/room_data_provider.dart';
import 'package:mp_tictactoe/resources/socket_methods.dart';
import 'package:mp_tictactoe/views/scoreboard.dart';
import 'package:mp_tictactoe/views/tictactoe_board.dart';
import 'package:mp_tictactoe/views/waiting_lobby.dart';
import 'package:provider/provider.dart';

class GameScreen extends StatefulWidget {
  static String routeName = '/game';
  const GameScreen({super.key});

  @override
  State<GameScreen> createState() => _GameScreenState();
}

class _GameScreenState extends State<GameScreen> {
  final SocketMethods _socketMethods = SocketMethods();

  @override
  void initState() {
    super.initState();
    _socketMethods.updateRoomListener(context);
    _socketMethods.tappedListener(context);
    _socketMethods.roundOverListener(context);
    _socketMethods.endGameListener(context);
    _socketMethods.opponentLeftListener(context);
    _socketMethods.errorOccuredListener(context);
  }

  @override
  void dispose() {
    _socketMethods.dispose();
    // Leaving this screen (back button or end of game) frees the room.
    _socketMethods.leaveRoom();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    RoomDataProvider roomDataProvider = Provider.of<RoomDataProvider>(context);
    final bool myTurn =
        roomDataProvider.roomData['turn']?['socketID'] ==
        _socketMethods.socketClient.id;

    return Scaffold(
      body:
          roomDataProvider.roomData['isJoin'] == true
              ? const WaitingLobby()
              : SafeArea(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.start,
                  children: [
                    const Scoreboard(),
                    const TicTacToeBoard(),
                    const SizedBox(height: 12),
                    Text(
                      myTurn
                          ? 'Your turn'
                          : '${roomDataProvider.roomData['turn']?['nickname'] ?? ''}\'s turn',
                      style: const TextStyle(fontSize: 18),
                    ),
                  ],
                ),
              ),
    );
  }
}
