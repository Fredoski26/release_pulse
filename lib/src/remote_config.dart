/// Release rules published by the backend.
class RemoteConfig {
  const RemoteConfig({
    required this.minBuild,
    required this.message,
    required this.blockedBuilds,
  });

  factory RemoteConfig.fromJson(Map<String, dynamic> json) {
    final blocked = json['blockedBuilds'];
    return RemoteConfig(
      minBuild: (json['minBuild'] as num?)?.toInt() ?? 1,
      message: (json['message'] as String?) ?? '',
      blockedBuilds: blocked is List
          ? blocked.whereType<num>().map((value) => value.toInt()).toList()
          : const <int>[],
    );
  }

  /// Builds below this number must be updated.
  final int minBuild;

  /// Optional text shown to the user.
  final String message;

  /// Build numbers that were withdrawn after a bad release.
  final List<int> blockedBuilds;
}

enum ReleaseStatus { ok, updateRequired, withdrawn, unknown }

/// Decides what the app should tell the user about this build.
ReleaseStatus evaluateRelease(int buildNumber, RemoteConfig? config) {
  if (config == null) {
    return ReleaseStatus.unknown;
  }
  if (config.blockedBuilds.contains(buildNumber)) {
    return ReleaseStatus.withdrawn;
  }
  if (buildNumber < config.minBuild) {
    return ReleaseStatus.updateRequired;
  }
  return ReleaseStatus.ok;
}
