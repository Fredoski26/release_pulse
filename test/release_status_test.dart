import 'package:flutter_test/flutter_test.dart';
import 'package:release_pulse/src/remote_config.dart';

void main() {
  const config = RemoteConfig(
    minBuild: 10,
    message: '',
    blockedBuilds: <int>[12],
  );

  group('evaluateRelease', () {
    test('is unknown when there is no config', () {
      expect(evaluateRelease(11, null), ReleaseStatus.unknown);
    });

    test('is ok at or above the minimum build', () {
      expect(evaluateRelease(10, config), ReleaseStatus.ok);
      expect(evaluateRelease(11, config), ReleaseStatus.ok);
    });

    test('requires an update below the minimum build', () {
      expect(evaluateRelease(9, config), ReleaseStatus.updateRequired);
    });

    test('reports withdrawn builds even above the minimum', () {
      expect(evaluateRelease(12, config), ReleaseStatus.withdrawn);
    });
  });

  group('RemoteConfig.fromJson', () {
    test('reads all fields', () {
      final parsed = RemoteConfig.fromJson(<String, dynamic>{
        'minBuild': 5,
        'message': 'hello',
        'blockedBuilds': <int>[3, 4],
      });
      expect(parsed.minBuild, 5);
      expect(parsed.message, 'hello');
      expect(parsed.blockedBuilds, <int>[3, 4]);
    });

    test('uses safe defaults for missing fields', () {
      final parsed = RemoteConfig.fromJson(<String, dynamic>{});
      expect(parsed.minBuild, 1);
      expect(parsed.message, '');
      expect(parsed.blockedBuilds, isEmpty);
    });
  });
}
