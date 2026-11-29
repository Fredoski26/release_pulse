import 'package:flutter/material.dart';

import 'build_info.dart';
import 'remote_config.dart';

const List<String> kReleaseChecklist = <String>[
  'Tests passed on CI',
  'Version bumped and tagged',
  'Signed builds uploaded',
  'Testers notified',
];

class HomePage extends StatefulWidget {
  const HomePage({
    super.key,
    required this.loadBuildInfo,
    required this.loadConfig,
  });

  final Future<BuildInfo> Function() loadBuildInfo;
  final Future<RemoteConfig?> Function() loadConfig;

  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomeData {
  const _HomeData({required this.info, required this.status});

  final BuildInfo info;
  final ReleaseStatus status;
}

class _HomePageState extends State<HomePage> {
  late final Future<_HomeData> _future = _load();
  final Set<String> _done = <String>{};

  Future<_HomeData> _load() async {
    final info = await widget.loadBuildInfo();
    final config = await widget.loadConfig();
    return _HomeData(
      info: info,
      status: evaluateRelease(info.buildNumber, config),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Release Pulse')),
      body: FutureBuilder<_HomeData>(
        future: _future,
        builder: (context, snapshot) {
          if (snapshot.hasError) {
            return const Center(child: Text('Could not load build info'));
          }
          final data = snapshot.data;
          if (data == null) {
            return const Center(child: CircularProgressIndicator());
          }
          return ListView(
            padding: const EdgeInsets.all(16),
            children: [
              _VersionCard(info: data.info),
              const SizedBox(height: 12),
              _StatusBanner(status: data.status),
              const SizedBox(height: 24),
              Text(
                'Release checklist',
                style: Theme.of(context).textTheme.titleMedium,
              ),
              for (final item in kReleaseChecklist)
                CheckboxListTile(
                  value: _done.contains(item),
                  title: Text(item),
                  onChanged: (checked) {
                    setState(() {
                      if (checked ?? false) {
                        _done.add(item);
                      } else {
                        _done.remove(item);
                      }
                    });
                  },
                ),
            ],
          );
        },
      ),
    );
  }
}

class _VersionCard extends StatelessWidget {
  const _VersionCard({required this.info});

  final BuildInfo info;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              info.label,
              key: const Key('version-label'),
              style: Theme.of(context).textTheme.headlineMedium,
            ),
            const SizedBox(height: 8),
            Chip(
              key: const Key('environment-chip'),
              label: Text(info.environment),
            ),
          ],
        ),
      ),
    );
  }
}

class _StatusBanner extends StatelessWidget {
  const _StatusBanner({required this.status});

  final ReleaseStatus status;

  String get _text => switch (status) {
        ReleaseStatus.ok => 'This build is up to date.',
        ReleaseStatus.updateRequired => 'Update required',
        ReleaseStatus.withdrawn =>
          'This build was withdrawn. Please update.',
        ReleaseStatus.unknown => 'Release status unavailable (offline?)',
      };

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final color = switch (status) {
      ReleaseStatus.ok => scheme.primaryContainer,
      ReleaseStatus.unknown => scheme.secondaryContainer,
      ReleaseStatus.updateRequired ||
      ReleaseStatus.withdrawn =>
        scheme.errorContainer,
    };
    return Card(
      key: const Key('status-banner'),
      color: color,
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Text(_text),
      ),
    );
  }
}
