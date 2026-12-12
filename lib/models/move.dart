/// One move, sent (encrypted) as a plain sentence such as
/// "player 1 played X in block 5".
///
/// Player 1 is X and player 2 is O. Blocks are numbered 1-9, row by row,
/// so block = board index + 1. The server reads the same format (server/game.js).
class Move {
  final int playerNumber;
  final String letter;
  final int index;

  const Move({
    required this.playerNumber,
    required this.letter,
    required this.index,
  });

  String toSentence() =>
      'player $playerNumber played $letter in block ${index + 1}';

  static final _pattern = RegExp(
    r'^player ([12]) played ([XO]) in block ([1-9])$',
  );

  /// Reads a sentence back. Returns null if it is not a move.
  static Move? tryParse(String text) {
    final match = _pattern.firstMatch(text.trim());
    if (match == null) return null;
    return Move(
      playerNumber: int.parse(match[1]!),
      letter: match[2]!,
      index: int.parse(match[3]!) - 1,
    );
  }
}
