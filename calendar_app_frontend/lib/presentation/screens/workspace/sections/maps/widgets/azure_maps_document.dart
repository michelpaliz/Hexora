import 'dart:convert';

import 'azure_maps_types.dart';

String buildAzureMapsDocument({
  required String instanceId,
  required String clientId,
  required String accessToken,
  required List<AzureMapPin> pins,
  required String? selectedPinId,
  required AzureMapSelection? selection,
  required AzureMapUserLocation? userLocation,
  AzureMapRoute? route,
  String language = 'es-ES',
  bool darkMode = false,
}) {
  final isEs = language.toLowerCase().startsWith('es');
  final config = jsonEncode(<String, dynamic>{
    'instanceId': instanceId,
    'darkMode': darkMode,
    'clientId': clientId,
    'accessToken': accessToken,
    'pins': pins.map((pin) => pin.toJson()).toList(growable: false),
    'selectedPinId': selectedPinId,
    'selection': selection?.toJson(),
    'userLocation': userLocation?.toJson(),
    'route': route?.toJson(),
    'language': language,
  }).replaceAll('</', r'<\/');

  return '''<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
  <link rel="stylesheet" href="https://atlas.microsoft.com/sdk/javascript/mapcontrol/3/atlas.min.css" type="text/css">
  <script src="https://atlas.microsoft.com/sdk/javascript/mapcontrol/3/atlas.min.js"></script>
  <style>
    html,body,#map{width:100%;height:100%;margin:0;overflow:hidden;background:${darkMode ? '#162739' : '#eef2f7'};font-family:Inter,Arial,sans-serif}
    .pin{width:28px;height:28px;border-radius:50% 50% 50% 0;background:#35649a;border:3px solid white;box-shadow:0 3px 10px rgba(15,23,42,.3);transform:rotate(-45deg)}
    .pin:after{content:'';position:absolute;width:8px;height:8px;border-radius:50%;background:white;top:7px;left:7px}
    .pin-selected{width:34px;height:34px;background:#ef7b45;border-width:4px;box-shadow:0 0 0 6px rgba(239,123,69,.24),0 5px 16px rgba(15,23,42,.42)}
    .pin-selected:after{width:10px;height:10px;top:8px;left:8px}
    .pin-worker{background:#16a34a}
    .pin-worker.pin-selected{background:#ef7b45}
    .route-pin{display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:#1769d2;color:white;border:3px solid white;box-shadow:0 3px 12px rgba(15,23,42,.35);font:700 13px Inter,Arial,sans-serif}
    .route-pin.pin-selected{background:#ef7b45;box-shadow:0 0 0 5px rgba(239,123,69,.22),0 4px 14px rgba(15,23,42,.4)}
    .selected-pin{width:32px;height:32px;border-radius:50% 50% 50% 0;background:#ef7b45;border:3px solid white;box-shadow:0 4px 14px rgba(15,23,42,.38);transform:rotate(-45deg);cursor:grab}
    .selected-pin:after{content:'';position:absolute;width:10px;height:10px;border-radius:50%;background:white;top:8px;left:8px}
    .user-location{position:relative;display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:#1677ff;border:3px solid white;box-shadow:0 3px 12px rgba(15,23,42,.48)}
    .user-location:before{content:'';position:absolute;inset:-11px;border-radius:50%;background:rgba(22,119,255,.28);animation:pulse 1.8s ease-out infinite}
    .user-location svg{position:relative;z-index:1;width:19px;height:19px;fill:white;filter:drop-shadow(0 1px 1px rgba(0,0,0,.18))}
    @keyframes pulse{0%{transform:scale(.55);opacity:1}100%{transform:scale(1.45);opacity:0}}
    .loading{position:absolute;inset:0;display:grid;place-items:center;color:${darkMode ? '#dce6f1' : '#475569'};font-size:14px;background:${darkMode ? '#162739' : '#eef2f7'}}
  </style>
</head>
<body>
  <div id="map"><div class="loading">${isEs ? 'Cargando mapa...' : 'Loading map...'}</div></div>
  <script>
    const config = $config;
    function normalizeToken(value) {
      return String(value || '').trim().replace(/^Bearer\\s+/i, '');
    }

    const mapClientId = String(config.clientId || '').trim();
    let currentToken = normalizeToken(config.accessToken);
    let pins = config.pins || [];
    let selectedPinId = config.selectedPinId || null;
    let selection = config.selection || null;
    let userLocation = config.userLocation || null;
    let route = config.route || null;
    let map;
    let selectedMarker;
    let pinMarkers = [];
    let circleSource;
    let userMarker;
    let popup;
    let routeSource;

    function notify(type, payload) {
      const message = Object.assign({type:type, instanceId:config.instanceId}, payload || {});
      if (window.HexoraMapChannel && window.HexoraMapChannel.postMessage) {
        window.HexoraMapChannel.postMessage(JSON.stringify(message));
      } else if (window.parent) {
        window.parent.postMessage(JSON.stringify(message), '*');
      }
    }

    function circleCoordinates(lon, lat, radius) {
      const points = [];
      const earth = 6378137;
      const latRad = lat * Math.PI / 180;
      for (let i=0;i<=72;i++) {
        const angle = i * 2 * Math.PI / 72;
        const dLat = (radius / earth) * Math.sin(angle);
        const dLon = (radius / (earth * Math.cos(latRad))) * Math.cos(angle);
        points.push([lon + dLon * 180 / Math.PI, lat + dLat * 180 / Math.PI]);
      }
      return points;
    }

    function renderCircle() {
      if (!circleSource) return;
      circleSource.clear();
      if (!selection) return;
      circleSource.add(new atlas.data.Feature(new atlas.data.Polygon([
        circleCoordinates(selection.longitude, selection.latitude, selection.radiusMeters || 75)
      ])));
    }

    function renderSelection() {
      if (!map || !map.markers) return;
      if (selectedMarker) map.markers.remove(selectedMarker);
      selectedMarker = null;
      if (!selection) { renderCircle(); return; }
      selectedMarker = new atlas.HtmlMarker({
        position:[selection.longitude, selection.latitude],
        draggable:true,
        htmlContent:'<div class="selected-pin"></div>',
        anchor:'bottom'
      });
      map.markers.add(selectedMarker);
      map.events.add('dragend', selectedMarker, function () {
        const p = selectedMarker.getOptions().position;
        selection.latitude = p[1];
        selection.longitude = p[0];
        renderCircle();
        notify('hexora-map-selection', {latitude:p[1], longitude:p[0]});
      });
      renderCircle();
    }

    function renderPins() {
      if (!map || !map.markers) return;
      pinMarkers.forEach(function(marker){ map.markers.remove(marker); });
      pinMarkers = [];
      if (popup) { popup.close(); popup = null; }
      const orderedPins = pins.slice().sort(function(a,b){
        return (a.id === selectedPinId ? 1 : 0) - (b.id === selectedPinId ? 1 : 0);
      });
      orderedPins.forEach(function(pin){
        const isSelected = pin.id === selectedPinId;
        const isWorker = pin.type === 'worker';
        const cls = 'pin' + (isWorker ? ' pin-worker' : '') + (isSelected ? ' pin-selected' : '');
        const markerHtml = pin.order == null
          ? '<div class="' + cls + '"></div>'
          : '<div class="route-pin' + (isSelected ? ' pin-selected' : '') + '">' + String(pin.order) + '</div>';
        const marker = new atlas.HtmlMarker({
          position:[pin.longitude,pin.latitude],
          htmlContent:markerHtml,
          anchor:'bottom'
        });
        map.markers.add(marker);
        map.events.add('click', marker, function(){
          notify('hexora-map-pin', {id:pin.id});
        });
        pinMarkers.push(marker);
        if (isSelected) {
          const content = document.createElement('div');
          content.textContent = pin.title || (pin.type === 'worker' ? 'Trabajador' : 'Cliente');
          content.style.cssText = 'padding:8px 12px;font:600 13px Inter,Arial,sans-serif;color:#162739';
          popup = new atlas.Popup({content:content, position:[pin.longitude,pin.latitude], pixelOffset:[0,-36]});
          popup.open(map);
        }
      });
      const numberedPositions = pins
        .filter(function(pin){ return pin.order != null; })
        .map(function(pin){ return [pin.longitude,pin.latitude]; });
      const hasRoadGeometry = route && Array.isArray(route.coordinates) && route.coordinates.length > 1;
      if (!hasRoadGeometry && numberedPositions.length > 1) {
        try {
          map.setCamera({bounds:atlas.data.BoundingBox.fromPositions(numberedPositions),padding:46,duration:500});
        } catch (_) {}
      }
    }

    function renderRoute() {
      if (!routeSource) return;
      routeSource.clear();
      const coordinates = route && Array.isArray(route.coordinates) ? route.coordinates : [];
      if (coordinates.length < 2) { renderPins(); return; }
      routeSource.add(new atlas.data.Feature(new atlas.data.LineString(coordinates)));
      try {
        map.setCamera({bounds:atlas.data.BoundingBox.fromPositions(coordinates),padding:46,duration:500});
      } catch (_) {}
    }

    function renderUserLocation() {
      if (!map || !map.markers) return;
      if (userMarker) map.markers.remove(userMarker);
      userMarker = null;
      if (!userLocation) return;
      userMarker = new atlas.HtmlMarker({
        position:[userLocation.longitude,userLocation.latitude],
        htmlContent:'<div class="user-location" title="${isEs ? 'Tu ubicación actual' : 'Your current location'}" aria-label="${isEs ? 'Tu ubicación actual' : 'Your current location'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4Zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4Z"/></svg></div>',
        anchor:'center'
      });
      map.markers.add(userMarker);
    }

    function setCamera(latitude, longitude, zoom) {
      if (!map) return;
      map.setCamera({center:[longitude,latitude],zoom:zoom || 17,duration:650,type:'ease'});
    }

    try {
      if (!mapClientId || !currentToken) {
        throw new Error('${isEs ? 'Faltan las credenciales de Azure Maps.' : 'Azure Maps credentials are missing.'}');
      }
      const center = selection
        ? [selection.longitude,selection.latitude]
        : userLocation
          ? [userLocation.longitude,userLocation.latitude]
          : pins.length ? [pins[0].longitude,pins[0].latitude] : [-3.7038,40.4168];
      map = new atlas.Map('map', {
        center:center,
        zoom:(selection || pins.length) ? 15 : 5,
        language:config.language || 'es-ES',
        view:'Auto',
        style:'satellite',
        authOptions:{
          authType:atlas.AuthenticationType.anonymous,
          clientId:mapClientId,
          getToken:function(resolve,reject){
            if (currentToken) resolve(currentToken);
            else reject(new Error('${isEs ? 'No hay un token disponible para Azure Maps.' : 'No Azure Maps token is available.'}'));
          }
        },
        transformRequest:function(url){
          if (!url || !url.startsWith('https://atlas.microsoft.com/')) {
            return {url:url};
          }
          return {
            url:url,
            headers:{'x-ms-client-id':mapClientId}
          };
        }
      });
      map.events.add('ready', function(){
        circleSource = new atlas.source.DataSource();
        routeSource = new atlas.source.DataSource();
        map.sources.add(circleSource);
        map.sources.add(routeSource);
        map.layers.add(new atlas.layer.LineLayer(routeSource, null, {
          strokeColor:'#1769d2',strokeWidth:5,strokeOpacity:0.9,lineJoin:'round',lineCap:'round'
        }));
        map.layers.add(new atlas.layer.PolygonLayer(circleSource, null, {
          fillColor:'#3973ad',fillOpacity:0.16
        }));
        map.layers.add(new atlas.layer.LineLayer(circleSource, null, {
          strokeColor:'#2f659d',strokeWidth:2
        }));
        renderUserLocation();
        renderRoute();
        renderPins();
        renderSelection();
        map.events.add('click', function(event){
          if (!selection || !event.position) return;
          selection.latitude = event.position[1];
          selection.longitude = event.position[0];
          renderSelection();
          notify('hexora-map-selection', {latitude:event.position[1],longitude:event.position[0]});
        });
        notify('hexora-map-ready');
      });
      map.events.add('error', function(event){
        notify('hexora-map-error', {message:(event && event.error && event.error.message) || '${isEs ? 'No se pudo cargar Azure Maps.' : 'Azure Maps could not be loaded.'}'});
      });
      map.events.add('load', function(){ notify('hexora-map-loaded'); });
      if (window.ResizeObserver) {
        new ResizeObserver(function(){ map.resize(); }).observe(document.getElementById('map'));
      }
      try {
        map.controls.add(new atlas.control.ZoomControl(), {position:'bottom-right'});
        map.controls.add(new atlas.control.StyleControl({mapStyles:['road','night','satellite','satellite_road_labels']}), {position:'top-right'});
      } catch (_) {
        // Controls are optional; the map and location picker remain usable.
      }
    } catch (error) {
      notify('hexora-map-error', {message:error && error.message ? error.message : '${isEs ? 'No se pudo iniciar Azure Maps.' : 'Azure Maps could not be started.'}'});
    }

    window.addEventListener('message', function(event){
      let data = event.data;
      if (typeof data === 'string') {
        try { data = JSON.parse(data); } catch (_) { return; }
      }
      if (!data || data.instanceId !== config.instanceId) return;
      if (data.action === 'theme' && config.darkMode !== data.darkMode) {
        config.darkMode = data.darkMode;
        // Theme changes must preserve the user's chosen map layer.
        document.body.style.background = data.darkMode ? '#162739' : '#eef2f7';
      }
      if (data.action === 'language' && data.language) {
        config.language = data.language;
        try { map.setStyle({language:data.language}); } catch (_) {}
      }
      if (data.action === 'token') currentToken = normalizeToken(data.accessToken);
      if (data.action === 'pins') { pins = data.pins || []; renderPins(); }
      if (data.action === 'selected-pin') { selectedPinId = data.selectedPinId || null; renderPins(); }
      if (data.action === 'selection') { selection = data.selection || null; renderSelection(); }
      if (data.action === 'user-location') { userLocation = data.userLocation || null; renderUserLocation(); }
      if (data.action === 'route') { route = data.route || null; renderRoute(); }
      if (data.action === 'camera') setCamera(data.latitude,data.longitude,data.zoom);
    });
  </script>
</body>
</html>''';
}
