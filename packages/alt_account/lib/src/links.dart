import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import 'client.dart';
import 'handoff.dart';
import 'models.dart';
import 'ui/rules_screen.dart';
import 'ui/support_screen.dart';

/// Where a notification leads (Module 2): `<app>://<path>`, with app = `alter`, `altera` or `altar` (that app's
/// screen; ALTAR's paths are also its website's) or `alt` (ALT account screens every app has:
/// `alt://support/case/<n>`, `alt://support/appeal/<n>`, `alt://account/security`, `alt://rules`). Anything else
/// is not an ALT link and is never followed. A bare `/path` is an ALTAR path (older notifications).
class AltLink {
  const AltLink(this.app, this.path);

  /// `alt`, `alter`, `altera` or `altar`.
  final String app;

  /// Without the leading slash; may carry a query (`chats/42`, `wallet`).
  final String path;

  static final _shape = RegExp(r'^(alt|alter|altera|altar)://([\w\-./?=&%#~]*)$');

  static AltLink? parse(String? link) {
    if (link == null || link.isEmpty) return null;
    final m = _shape.firstMatch(link.startsWith('/') ? 'altar:/$link' : link);
    return m == null ? null : AltLink(m.group(1)!, m.group(2)!);
  }

  /// The app it belongs to; null for ALT account links.
  AltPlatform? get platform => switch (app) {
        'alter' => AltPlatform.alter,
        'altera' => AltPlatform.altera,
        'altar' => AltPlatform.altar,
        _ => null,
      };

  List<String> get segments => path.split('?').first.split('/').where((s) => s.isNotEmpty).toList();

  int? _support(String what) {
    final s = segments;
    return app == 'alt' && s.length == 3 && s[0] == 'support' && s[1] == what ? int.tryParse(s[2]) : null;
  }

  /// The staff decision (its case number) this link appeals: `alt://support/appeal/<n>`.
  int? get appealOf => _support('appeal');

  /// The case this link opens: `alt://support/case/<n>`.
  int? get caseNumber => _support('case');

  @override
  String toString() => '$app://$path';
}

/// Opens a notification's link. This app's own links go to [goInApp] (with the path, e.g. `/training`); ALT
/// account links open here, the same in every app (Help & support, an appeal already filled in, the rules), and
/// account settings through [openAccount]; another app's links through [openOtherApp] (see [openAltAppOrSite]).
/// Returns false when there is no ALT link to follow.
Future<bool> openAltLink(
  BuildContext context, {
  required String? link,
  required AltAccountClient client,
  required void Function(String path) goInApp,
  VoidCallback? openAccount,
  Future<void> Function(AltPlatform app, String path)? openOtherApp,
}) async {
  final l = AltLink.parse(link);
  if (l == null) return false;
  if (l.app == 'alt') {
    final s = l.segments;
    if (s.isNotEmpty && s.first == 'account') {
      openAccount?.call();
      return openAccount != null;
    }
    final Widget screen = s.isNotEmpty && s.first == 'rules'
        ? AltRulesScreen(client: client)
        : AltSupportScreen(client: client, appealOf: l.appealOf, openCase: l.caseNumber);
    await Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => screen));
    return true;
  }
  if (l.platform == client.platform) {
    goInApp('/${l.path}');
    return true;
  }
  if (openOtherApp == null) return false;
  await openOtherApp(l.platform!, l.path);
  return true;
}

/// The usual [openAltLink.openOtherApp] on a phone: ALTAR's pages open its website (same server), ALTER and
/// ALTERA open that app, signed in to the same account (handoff).
Future<void> Function(AltPlatform app, String path) openAltAppOrSite(AltAccountClient client, AltHandoff handoff) {
  return (app, path) async {
    if (app == AltPlatform.altar) {
      await launchUrl(Uri.parse('${client.apiUrl}/$path'), mode: LaunchMode.externalApplication);
    } else {
      await handoff.open(app);
    }
  };
}
