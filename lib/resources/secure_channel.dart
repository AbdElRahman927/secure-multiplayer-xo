import 'dart:convert';
import 'dart:math';
import 'dart:typed_data';

import 'package:pointycastle/export.dart';

/// Encrypts and decrypts game moves sent between the app and the server.
///
/// The plain text is a sentence such as "player 1 played X in block 5".
///
/// AES-256-CBC  : hides the move (a new random 16-byte IV for every message)
/// HMAC-SHA256  : proves the message was not changed on the way (encrypt-then-MAC)
///
/// Both sides share one secret: MOVE_SECRET_KEY, 64 hex characters (32 bytes).
/// Two separate keys are derived from it, one for AES and one for the HMAC.
/// The server has the same code in server/secure.js.
class SecureChannel {
  static const int _ivLength = 16;

  final Uint8List _encKey;
  final Uint8List _macKey;

  SecureChannel._(this._encKey, this._macKey);

  factory SecureChannel(String secretHex) {
    if (!RegExp(r'^[0-9a-fA-F]{64}$').hasMatch(secretHex)) {
      throw ArgumentError(
        'MOVE_SECRET_KEY must be 64 hex characters (32 bytes).',
      );
    }
    final secret = _fromHex(secretHex);
    return SecureChannel._(
      _hmac(secret, [utf8.encode('aes-key')]),
      _hmac(secret, [utf8.encode('hmac-key')]),
    );
  }

  /// Encrypts a text message. [iv] is only passed in by tests.
  Map<String, String> encrypt(String text, {Uint8List? iv}) {
    iv ??= _randomBytes(_ivLength);
    final plain = Uint8List.fromList(utf8.encode(text));
    final data = _aes(forEncryption: true, iv: iv, input: plain);
    return {
      'iv': base64.encode(iv),
      'data': base64.encode(data),
      'mac': base64.encode(_hmac(_macKey, [iv, data])),
    };
  }

  /// Checks the HMAC, then decrypts. Throws if the message was tampered with.
  String decrypt(Object? message) {
    if (message is! Map) {
      throw const FormatException('Not an encrypted message.');
    }
    final iv = base64.decode(message['iv'].toString());
    final data = base64.decode(message['data'].toString());
    final received = base64.decode(message['mac'].toString());
    if (iv.length != _ivLength ||
        !_sameBytes(received, _hmac(_macKey, [iv, data]))) {
      throw const FormatException('Message failed the integrity check.');
    }
    final plain = _aes(forEncryption: false, iv: iv, input: data);
    return utf8.decode(plain);
  }

  Uint8List _aes({
    required bool forEncryption,
    required Uint8List iv,
    required Uint8List input,
  }) {
    final cipher = PaddedBlockCipherImpl(
      PKCS7Padding(),
      CBCBlockCipher(AESEngine()),
    )..init(
      forEncryption,
      PaddedBlockCipherParameters<CipherParameters, CipherParameters?>(
        ParametersWithIV<KeyParameter>(KeyParameter(_encKey), iv),
        null,
      ),
    );
    return cipher.process(input);
  }

  static Uint8List _hmac(Uint8List key, List<List<int>> parts) {
    final mac = HMac(SHA256Digest(), 64)..init(KeyParameter(key));
    for (final part in parts) {
      final bytes = Uint8List.fromList(part);
      mac.update(bytes, 0, bytes.length);
    }
    final out = Uint8List(mac.macSize);
    mac.doFinal(out, 0);
    return out;
  }

  /// Compares in constant time, so timing does not reveal how much matched.
  static bool _sameBytes(List<int> a, List<int> b) {
    if (a.length != b.length) return false;
    var diff = 0;
    for (var i = 0; i < a.length; i++) {
      diff |= a[i] ^ b[i];
    }
    return diff == 0;
  }

  static Uint8List _randomBytes(int length) {
    final random = Random.secure();
    return Uint8List.fromList(
      List.generate(length, (_) => random.nextInt(256)),
    );
  }

  static Uint8List _fromHex(String hex) => Uint8List.fromList([
    for (var i = 0; i < hex.length; i += 2)
      int.parse(hex.substring(i, i + 2), radix: 16),
  ]);
}
