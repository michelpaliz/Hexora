enum AzureMapPinType { client, worker }

class AzureMapPin {
  const AzureMapPin({
    required this.id,
    required this.title,
    required this.latitude,
    required this.longitude,
    required this.radiusMeters,
    this.type = AzureMapPinType.client,
    this.order,
  });

  final String id;
  final String title;
  final double latitude;
  final double longitude;
  final double radiusMeters;
  final AzureMapPinType type;
  final int? order;

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'title': title,
        'latitude': latitude,
        'longitude': longitude,
        'radiusMeters': radiusMeters,
        'type': type.name,
        if (order != null) 'order': order,
      };
}

class AzureMapRoute {
  const AzureMapRoute({required this.coordinates});

  /// Road geometry as [longitude, latitude] pairs returned by the provider.
  final List<List<double>> coordinates;

  Map<String, dynamic> toJson() => <String, dynamic>{
        'coordinates': coordinates,
      };
}

class AzureMapSelection {
  const AzureMapSelection({
    required this.latitude,
    required this.longitude,
    required this.radiusMeters,
  });

  final double latitude;
  final double longitude;
  final double radiusMeters;

  Map<String, dynamic> toJson() => <String, dynamic>{
        'latitude': latitude,
        'longitude': longitude,
        'radiusMeters': radiusMeters,
      };
}

class AzureMapUserLocation {
  const AzureMapUserLocation({
    required this.latitude,
    required this.longitude,
    this.accuracyMeters,
  });

  final double latitude;
  final double longitude;
  final double? accuracyMeters;

  Map<String, dynamic> toJson() => <String, dynamic>{
        'latitude': latitude,
        'longitude': longitude,
        if (accuracyMeters != null) 'accuracyMeters': accuracyMeters,
      };
}

class AzureMapCameraTarget {
  const AzureMapCameraTarget({
    required this.latitude,
    required this.longitude,
    this.zoom = 17,
    required this.requestId,
  });

  final double latitude;
  final double longitude;
  final double zoom;
  final int requestId;
}
