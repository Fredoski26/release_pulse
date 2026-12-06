import 'package:package_info_plus/package_info_plus.dart';

import 'build_info.dart';

/// Set at build time with `--dart-define=BUILD_ENV=production`.
const String kBuildEnvironment = String.fromEnvironment(
  'BUILD_ENV',
  defaultValue: 'development',
);
//defaultValue: 'http://10.0.2.2:3000'
/// Set at build time with `--dart-define=API_BASE_URL=https://api.example.com`.
/// An empty value disables the remote release check.
const String kApiBaseUrl = String.fromEnvironment('API_BASE_URL',
    defaultValue: 'http://10.0.2.2:3000'

);

Future<BuildInfo> loadBuildInfo() async {
  final info = await PackageInfo.fromPlatform();
  return BuildInfo(
    versionName: info.version,
    buildNumber: BuildInfo.parseBuildNumber(info.buildNumber),
    environment: kBuildEnvironment,
  );
}
