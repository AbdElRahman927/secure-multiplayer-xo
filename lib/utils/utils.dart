import 'package:flutter/material.dart';

void showSnackBar(BuildContext context, String content) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(content)));
}

/// Shown after each round. The server has already cleared the board.
void showGameDialog(BuildContext context, String text) {
  showDialog(
    barrierDismissible: false,
    context: context,
    builder: (dialogContext) {
      return AlertDialog(
        title: Text(text),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext),
            child: const Text('Play Again'),
          ),
        ],
      );
    },
  );
}

/// Shown when the game is over (someone won or the opponent left).
/// Takes the player back to the main menu.
void showEndDialog(BuildContext context, String text) {
  showDialog(
    barrierDismissible: false,
    context: context,
    builder: (dialogContext) {
      return AlertDialog(
        title: Text(text),
        actions: [
          TextButton(
            onPressed:
                () =>
                    Navigator.popUntil(dialogContext, (route) => route.isFirst),
            child: const Text('Back to Menu'),
          ),
        ],
      );
    },
  );
}
