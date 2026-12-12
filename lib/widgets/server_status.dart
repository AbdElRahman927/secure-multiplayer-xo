import 'package:flutter/material.dart';
import 'package:mp_tictactoe/resources/socket_client.dart';

/// Small line that tells the player whether the game server is reachable.
/// Free hosting can take a minute to wake up, so this explains the wait.
class ServerStatusText extends StatelessWidget {
  const ServerStatusText({super.key});

  @override
  Widget build(BuildContext context) {
    if (moveChannel == null) {
      return const Text(
        'Encryption key missing: run with --dart-define-from-file=app_config.json',
        style: TextStyle(fontSize: 13, color: Colors.redAccent),
        textAlign: TextAlign.center,
      );
    }
    return ValueListenableBuilder<ServerStatus>(
      valueListenable: SocketClient.instance.status,
      builder: (context, status, _) {
        final (String text, Color color) = switch (status) {
          ServerStatus.connected => ('Connected to server', Colors.greenAccent),
          ServerStatus.connecting => (
            'Connecting to server... (this can take up to a minute)',
            Colors.amberAccent,
          ),
          ServerStatus.disconnected => (
            'Server unreachable, retrying...',
            Colors.redAccent,
          ),
        };
        return Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.circle, size: 10, color: color),
            const SizedBox(width: 8),
            Flexible(
              child: Text(
                text,
                style: const TextStyle(fontSize: 13, color: Colors.white70),
                textAlign: TextAlign.center,
              ),
            ),
          ],
        );
      },
    );
  }
}
