import 'package:flutter_test/flutter_test.dart';
import 'package:release_pulse/src/build_info.dart';

void main() {
  group('BuildInfo', () {
    test('label combines version name and build number', () {
      const info = BuildInfo(
        versionName: '1.4.2',
        buildNumber: 87,
        environment: 'production',
      );
      expect(info.label, '1.4.2 (87)');
    });

    test('parseBuildNumber reads plain numbers', () {
      expect(BuildInfo.parseBuildNumber('42'), 42);
      expect(BuildInfo.parseBuildNumber(' 7 '), 7);
    });

    test('parseBuildNumber falls back to 0 for bad input', () {
      expect(BuildInfo.parseBuildNumber(''), 0);
      expect(BuildInfo.parseBuildNumber('abc'), 0);
    });
  });
}
