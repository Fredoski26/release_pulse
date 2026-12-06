import 'dart:convert';

import 'package:http/http.dart' as http;

import 'remote_config.dart';

class ApiClient {
  ApiClient({required this.baseUrl, http.Client? client})
      : _client = client ?? http.Client();

  final String baseUrl;
  final http.Client _client;

  /// Fetches the release rules. Returns null when no backend is configured,
  /// when the request fails, or when the response cannot be understood, so the
  /// app keeps working offline.
  Future<RemoteConfig?> fetchConfig() async {
    if (baseUrl.isEmpty) {
      return null;

    }
    try {
      final response = await _client
          .get(Uri.parse('$baseUrl/api/min-version'))
          .timeout(const Duration(seconds: 5));

      if (response.statusCode != 200) {
        return null;
      }
      final body = jsonDecode(response.body);
      if (body is! Map<String, dynamic>) {
        return null;
      }
      return RemoteConfig.fromJson(body);
    } on Exception {
      return null;
    }
  }
}
