import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:release_pulse/src/build_info.dart';
import 'package:release_pulse/src/home_page.dart';
import 'package:release_pulse/src/remote_config.dart';

Widget buildPage({RemoteConfig? config, int buildNumber = 45}) {
  return MaterialApp(
    home: HomePage(
      loadBuildInfo: () async => BuildInfo(
        versionName: '1.2.3',
        buildNumber: buildNumber,
        environment: 'staging',
      ),
      loadConfig: () async => config,
    ),
  );
}

void main() {
  testWidgets('shows the version label and environment', (tester) async {
    await tester.pumpWidget(buildPage());
    await tester.pumpAndSettle();

    expect(find.text('1.2.3 (45)'), findsOneWidget);
    expect(find.text('staging'), findsOneWidget);
  });

  testWidgets('shows an unavailable status when offline', (tester) async {
    await tester.pumpWidget(buildPage());
    await tester.pumpAndSettle();

    expect(find.text('Release status unavailable (offline?)'), findsOneWidget);
  });

  testWidgets('asks for an update when the build is too old', (tester) async {
    const config = RemoteConfig(
      minBuild: 50,
      message: '',
      blockedBuilds: <int>[],
    );
    await tester.pumpWidget(buildPage(config: config));
    await tester.pumpAndSettle();

    expect(find.text('Update required'), findsOneWidget);
  });

  testWidgets('shows a withdrawn build message', (tester) async {
    const config = RemoteConfig(
      minBuild: 1,
      message: '',
      blockedBuilds: <int>[45],
    );
    await tester.pumpWidget(buildPage(config: config));
    await tester.pumpAndSettle();

    expect(find.text('This build was withdrawn. Please update.'), findsOneWidget);
  });

  testWidgets('checklist items can be ticked', (tester) async {
    await tester.pumpWidget(buildPage());
    await tester.pumpAndSettle();

    final tile = find.widgetWithText(CheckboxListTile, 'Tests passed on CI');
    expect(tester.widget<CheckboxListTile>(tile).value, isFalse);

    await tester.tap(tile);
    await tester.pump();

    expect(tester.widget<CheckboxListTile>(tile).value, isTrue);
  });
}
