import 'package:flutter/foundation.dart';
import 'package:mp_tictactoe/resources/secure_channel.dart';
import 'package:socket_io_client/socket_io_client.dart' as io;

/// Address of the game server.
///
/// Pass your own with `--dart-define=SERVER_URL=https://your-server.example.com`.
/// Without it:
/// - the web app connects back to the address it was opened from, because the
///   Node server hosts the web app itself (this is what makes a tunnel link work);
/// - during `flutter run -d chrome` (a localhost page on another port) and on
///   desktop it uses the server on this computer;
/// - on the Android emulator it uses `10.0.2.2`, the emulator's name for the host.
String get serverUrl {
  const fromBuild = String.fromEnvironment('SERVER_URL');
  if (fromBuild.isNotEmpty) return fromBuild;
  if (kIsWeb) {
    final page = Uri.base;
    final isDevServer =
        (page.host == 'localhost' || page.host == '127.0.0.1') &&
        page.port != 3000;
    if (!isDevServer && page.hasScheme && page.scheme.startsWith('http')) {
      return page.origin;
    }
  }
  if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
    return 'http://10.0.2.2:3000';
  }
  return 'http://localhost:3000';
}

/// Encrypts moves. Null when MOVE_SECRET_KEY was not given at build time.
/// Pass it with `--dart-define-from-file=app_config.json` (see the README).
final SecureChannel? moveChannel = () {
  const key = String.fromEnvironment('MOVE_SECRET_KEY');
  try {
    return SecureChannel(key);
  } on ArgumentError {
    return null;
  }
}();

enum ServerStatus { connecting, connected, disconnected }

class SocketClient {
  late final io.Socket socket;

  /// Lets the UI show whether the server can be reached.
  final ValueNotifier<ServerStatus> status = ValueNotifier(
    ServerStatus.connecting,
  );

  static SocketClient? _instance;

  SocketClient._internal() {
    socket = io.io(
      serverUrl,
      io.OptionBuilder().setTransports(['websocket']).build(),
    );
    socket.onConnect((_) => status.value = ServerStatus.connected);
    socket.onDisconnect((_) => status.value = ServerStatus.disconnected);
    socket.onConnectError((_) => status.value = ServerStatus.disconnected);
    socket.onReconnectAttempt((_) => status.value = ServerStatus.connecting);
  }

  static SocketClient get instance {
    _instance ??= SocketClient._internal();
    return _instance!;
  }
}
