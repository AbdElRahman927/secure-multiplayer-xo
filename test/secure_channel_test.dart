import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:mp_tictactoe/resources/secure_channel.dart';

// Shared with server/test/secure.test.js: both sides must produce exactly
// this message, which proves Dart and Node agree.
const key = '000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f';
final iv = Uint8List.fromList([for (var i = 0xa0; i <= 0xaf; i++) i]);
const move = {'index': 4, 'roomId': '65a1b2c3d4e5f60718293a4b'};
const vector = {
  'iv': 'oKGio6SlpqeoqaqrrK2urw==',
  'data': 'O/WW6T45KIniImY+DqK49e6XgpvLo7vXeGalZIKjDs5sCJslCKlNJS0SC1k4w8ZD',
  'mac': 'l5aYn+LAdofRd5iRtMlLUglrhsvR/PWcuLbFq6yKyJ4=',
};

void main() {
  final channel = SecureChannel(key);

  test('matches the shared test vector from the server', () {
    expect(channel.encrypt(move, iv: iv), vector);
    expect(channel.decrypt(vector), move);
  });

  test('round-trips a move with a random IV', () {
    final a = channel.encrypt(move);
    final b = channel.encrypt(move);
    expect(a['data'], isNot(b['data']));
    expect(channel.decrypt(a), move);
  });

  test('rejects a changed message', () {
    final msg = channel.encrypt(move);
    final bytes = base64.decode(msg['data']!);
    bytes[0] ^= 1;
    expect(
      () => channel.decrypt({...msg, 'data': base64.encode(bytes)}),
      throwsFormatException,
    );
  });

  test('rejects a message made with another key', () {
    final other = SecureChannel('ff' * 32);
    expect(() => channel.decrypt(other.encrypt(move)), throwsFormatException);
  });

  test('rejects a bad key', () {
    expect(() => SecureChannel('too-short'), throwsArgumentError);
  });
}
