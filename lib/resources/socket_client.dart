import 'package:socket_io_client/socket_io_client.dart' as IO;

class SocketClient {
  IO.Socket? socket;
  static SocketClient? _instance;

  SocketClient._internal() {
  socket = IO.io('http://10.0.2.2:3000', <String, dynamic>{
    'transports': ['websocket'],
  });
  socket!.connect();

  // Add this for testing connection
  socket!.onConnect((_) {
    print('====Socket connected, sending ping');
    socket!.emit('ping');
  });

  socket!.on('pong', (_) {
    print('=====Received pong from server');
  });
}

  static SocketClient get instance {
    _instance ??= SocketClient._internal();
    return _instance!;
  }
}
