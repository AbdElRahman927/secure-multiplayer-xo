import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:mp_tictactoe/models/move.dart';
import 'package:mp_tictactoe/resources/secure_channel.dart';

// Shared with server/test/secure.test.js: both sides must produce exactly
// this message, which proves Dart and Node agree.
const key = '000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f';
final iv = Uint8List.fromList([for (var i = 0xa0; i <= 0xaf; i++) i]);
const move = 'player 1 played X in block 5';
const vector = {
  'iv': 'oKGio6SlpqeoqaqrrK2urw==',
  'data': 'gUbcOHpK5zwTkpvZvl3Nd+IDU7nP+2NSRyWZP8qD5GE=',
  'mac': 'ntk8HwYK1f2omx4Vl2hCbI4dYLKvYnuknyiiXzHod4c=',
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

  test('moves are written and read as sentences', () {
    const m = Move(playerNumber: 1, letter: 'X', index: 7);
    expect(m.toSentence(), 'player 1 played X in block 8');
    final back = Move.tryParse('player 2 played O in block 1')!;
    expect([back.playerNumber, back.letter, back.index], [2, 'O', 0]);
    expect(Move.tryParse('player 3 played X in block 8'), isNull);
    expect(Move.tryParse('player 1 played X in block 0'), isNull);
  });
}
