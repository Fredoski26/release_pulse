import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:release_pulse/src/api_client.dart';

void main() {
  const baseUrl = 'http://api.example.test';

  test('returns null when no base URL is configured', () async {
    final api = ApiClient(baseUrl: '');
    expect(await api.fetchConfig(), isNull);
  });

  test('parses a valid response', () async {
    final client = MockClient((request) async {
      expect(request.url.path, '/api/min-version');
      return http.Response(
        jsonEncode(<String, dynamic>{
          'minBuild': 5,
          'message': 'Please update',
          'blockedBuilds': <int>[3],
        }),
        200,
      );
    });
    final api = ApiClient(baseUrl: baseUrl, client: client);

    final config = await api.fetchConfig();

    expect(config, isNotNull);
    expect(config!.minBuild, 5);
    expect(config.blockedBuilds, <int>[3]);
  });

  test('returns null on a server error', () async {
    final client = MockClient((request) async => http.Response('oops', 500));
    final api = ApiClient(baseUrl: baseUrl, client: client);
    expect(await api.fetchConfig(), isNull);
  });

  test('returns null when the body is not JSON', () async {
    final client = MockClient((request) async => http.Response('nope', 200));
    final api = ApiClient(baseUrl: baseUrl, client: client);
    expect(await api.fetchConfig(), isNull);
  });

  test('returns null when the request throws', () async {
    final client = MockClient((request) async {
      throw http.ClientException('network down');
    });
    final api = ApiClient(baseUrl: baseUrl, client: client);
    expect(await api.fetchConfig(), isNull);
  });
}
