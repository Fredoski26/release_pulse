import 'package:flutter/material.dart';

import 'src/api_client.dart';
import 'src/build_info_loader.dart';
import 'src/home_page.dart';

void main() {
  runApp(const ReleasePulseApp());
}

class ReleasePulseApp extends StatelessWidget {
  const ReleasePulseApp({super.key});

  @override
  Widget build(BuildContext context) {
    final api = ApiClient(baseUrl: kApiBaseUrl);
    return MaterialApp(
      title: 'Release Pulse',
      theme: ThemeData(colorSchemeSeed: Colors.indigo, useMaterial3: true,),
      home: HomePage(
        loadBuildInfo: loadBuildInfo,
        loadConfig: api.fetchConfig,
      ),
    );
  }
}
