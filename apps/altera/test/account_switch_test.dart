import 'package:altera_app/models/post_model.dart';
import 'package:altera_app/providers/auth_provider.dart';
import 'package:altera_app/providers/saved_posts_provider.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

/// Signing out, or another account signing in on the same phone, must never show the previous person's
/// data (a bug found in testing: ALTERA kept the last account's notifications). Every provider that holds
/// one person's data watches [signedInAccountProvider] and is rebuilt from scratch when it changes.
void main() {
  test("a new account starts with none of the previous account's data", () {
    final account = StateProvider<String?>((ref) => 'account-a');
    final container = ProviderContainer(overrides: [
      signedInAccountProvider.overrideWith((ref) => ref.watch(account)),
    ]);
    addTearDown(container.dispose);

    container.read(savedPostsProvider.notifier).toggleSave(Post.fromJson({'id': 'p1', 'author_id': 'a'}));
    expect(container.read(savedPostsProvider).savedPosts, hasLength(1));

    container.read(account.notifier).state = 'account-b';
    expect(container.read(savedPostsProvider).savedPosts, isEmpty);

    container.read(savedPostsProvider.notifier).toggleSave(Post.fromJson({'id': 'p2', 'author_id': 'b'}));
    container.read(account.notifier).state = null; // signed out
    expect(container.read(savedPostsProvider).savedPosts, isEmpty);
  });
}
