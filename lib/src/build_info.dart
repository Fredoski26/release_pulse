/// Version details of the running build. Pure Dart so it is easy to unit test.
class BuildInfo {
  const BuildInfo({
    required this.versionName,
    required this.buildNumber,
    required this.environment,
  });

  final String versionName;
  final int buildNumber;
  final String environment;

  /// Human readable label, for example `1.4.2 (87)`.
  String get label => '$versionName ($buildNumber)';

  /// Parses the build number reported by the platform. Returns 0 when the
  /// value is missing or not a number.
  static int parseBuildNumber(String raw) => int.tryParse(raw.trim()) ?? 0;
}
