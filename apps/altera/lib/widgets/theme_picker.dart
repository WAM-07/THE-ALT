import 'package:flutter/material.dart';

import '../theme/app_theme.dart';

/// Settings → Preferences → Theme: ALTERA's palettes, each shown as a small preview in its own colours. Choosing
/// one re-colours the app at once and the sheet stays open, so the themes can be compared side by side.
Future<void> showAlteraThemePicker(BuildContext context) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (ctx) => const _ThemeSheet(),
  );
}

class _ThemeSheet extends StatelessWidget {
  const _ThemeSheet();

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ValueListenableBuilder<AlteraPalette>(
      valueListenable: AlteraPaletteController.current,
      builder: (context, active, _) => SafeArea(
        child: ConstrainedBox(
          constraints: BoxConstraints(maxHeight: MediaQuery.of(context).size.height * 0.85),
          child: ListView(
            shrinkWrap: true,
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            children: [
              Text('Theme', style: theme.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800)),
              const SizedBox(height: 4),
              Text('Colours only; the Design setting changes the elements.',
                  style: theme.textTheme.bodyMedium),
              const SizedBox(height: 14),
              for (final p in AlteraPalettes.all) ...[
                _PaletteRow(palette: p, selected: p.id == active.id),
                const SizedBox(height: 10),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _PaletteRow extends StatelessWidget {
  const _PaletteRow({required this.palette, required this.selected});

  final AlteraPalette palette;
  final bool selected;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final p = palette;
    final dark = p.mode == ThemeMode.dark;
    final canvas = dark ? p.backgroundDark : p.background;
    final card = dark ? p.surfaceDark : p.surface;
    final ink = dark ? p.textDark : p.ink;
    final soft = dark ? p.textTertiaryDark : p.textTertiary;
    final edge = dark ? p.borderDark : p.border;

    return Semantics(
      button: true,
      selected: selected,
      label: '${p.name} theme. ${p.note}',
      child: InkWell(
        borderRadius: BorderRadius.circular(18),
        onTap: () => AlteraPaletteController.set(p),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(18),
            border: Border.all(
              color: selected ? theme.colorScheme.primary : theme.dividerColor,
              width: selected ? 2 : 1,
            ),
          ),
          child: Row(
            children: [
              // A tiny screen in the palette's own colours: the canvas, a post card, a button.
              ExcludeSemantics(
                child: Container(
                  width: 92,
                  height: 72,
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: canvas,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: edge),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(
                        height: 30,
                        padding: const EdgeInsets.all(6),
                        decoration: BoxDecoration(color: card, borderRadius: BorderRadius.circular(7)),
                        child: Row(children: [
                          CircleAvatar(radius: 6, backgroundColor: p.secondary),
                          const SizedBox(width: 5),
                          Expanded(
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Container(height: 4, width: 30, color: ink),
                                const SizedBox(height: 3),
                                Container(height: 3, width: 22, color: soft),
                              ],
                            ),
                          ),
                        ]),
                      ),
                      const Spacer(),
                      Container(
                        height: 14,
                        width: 44,
                        decoration: BoxDecoration(color: p.primary, borderRadius: BorderRadius.circular(7)),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(p.name, style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                    const SizedBox(height: 2),
                    Text(p.note, style: theme.textTheme.bodyMedium),
                    const SizedBox(height: 6),
                    Row(children: [
                      for (final c in p.swatches)
                        Container(
                          width: 14,
                          height: 14,
                          margin: const EdgeInsets.only(right: 5),
                          decoration: BoxDecoration(
                            color: c,
                            shape: BoxShape.circle,
                            border: Border.all(color: theme.dividerColor),
                          ),
                        ),
                    ]),
                  ],
                ),
              ),
              if (selected) Icon(Icons.check_circle_rounded, color: theme.colorScheme.primary),
            ],
          ),
        ),
      ),
    );
  }
}
