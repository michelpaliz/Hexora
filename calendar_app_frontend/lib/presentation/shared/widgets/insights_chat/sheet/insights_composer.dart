import 'dart:async';

import 'package:flutter/material.dart';
import 'package:hexora/presentation/shared/widgets/chat/hexora_chat_style.dart';
import 'package:flutter/services.dart';
import 'package:hexora/theme/typography/typography_extension.dart';
import 'package:speech_to_text/speech_to_text.dart';

import '../insights_chat_message.dart';
import 'insights_chat_sheet_base.dart';

final SpeechToText _sharedSpeech = SpeechToText();
final ValueNotifier<String> _speechStatus = ValueNotifier<String>('');
final ValueNotifier<bool> _speechFailed = ValueNotifier<bool>(false);
Object? _speechOwner;

mixin InsightsComposer on InsightsChatSheetStateBase {
  bool _composerFocused = false;
  bool _listening = false;
  bool _startingVoice = false;
  bool _stoppingVoice = false;
  String _voicePrefix = '';
  bool _voiceIsSpanish = false;
  int _voiceSession = 0;
  Timer? _voiceStartTimeout;

  void initVoiceInput() {
    _speechStatus.addListener(_onSpeechStatus);
    _speechFailed.addListener(_onSpeechFailed);
  }

  void _onSpeechStatus() {
    if (!mounted || _speechOwner != this || !_listening) return;
    if (_speechStatus.value == SpeechToText.listeningStatus) {
      _voiceStartTimeout?.cancel();
    }
    if (_speechStatus.value == SpeechToText.doneStatus) _finishVoice();
  }

  void _finishVoice() {
    if (!mounted || _speechOwner != this) return;
    _voiceStartTimeout?.cancel();
    _voiceSession++;
    _speechOwner = null;
    setState(() {
      _listening = false;
      _stoppingVoice = false;
    });
  }

  void _onSpeechFailed() {
    if (!mounted ||
        _speechOwner != this ||
        !_listening ||
        !_speechFailed.value) {
      return;
    }
    _finishVoice();
    _voiceNotice(
      _voiceIsSpanish
          ? 'No se pudo reconocer la voz. Revisa el permiso del micrófono e inténtalo de nuevo.'
          : 'Speech recognition failed. Check microphone permission and try again.',
    );
  }

  void disposeVoiceInput() {
    _voiceStartTimeout?.cancel();
    _speechStatus.removeListener(_onSpeechStatus);
    _speechFailed.removeListener(_onSpeechFailed);
    _voiceSession++;
    if (_speechOwner == this) {
      _speechOwner = null;
      _sharedSpeech.cancel();
    }
  }

  void _voiceNotice(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message)),
    );
  }

  Future<void> _toggleVoice(bool isEs) async {
    if (_startingVoice) return;
    if (_listening) {
      if (_stoppingVoice) return;
      final session = _voiceSession;
      setState(() => _stoppingVoice = true);
      try {
        await _sharedSpeech.stop();
        // A final result may arrive after stop() returns. The plugin waits up
        // to two seconds for it, so keep the composer locked until then.
        await Future<void>.delayed(const Duration(milliseconds: 2200));
      } catch (_) {
        _voiceNotice(isEs
            ? 'No se pudo detener el dictado.'
            : 'Could not stop dictation.');
      } finally {
        if (mounted && session == _voiceSession) _finishVoice();
      }
      return;
    }
    if (_speechOwner != null || _sharedSpeech.isListening) {
      _voiceNotice(isEs
          ? 'Ya hay otro dictado en curso.'
          : 'Another dictation is already in progress.');
      return;
    }

    setState(() => _startingVoice = true);
    try {
      final available = await _sharedSpeech.initialize(
        onStatus: (status) => _speechStatus.value = status,
        onError: (_) => _speechFailed.value = true,
        options: [SpeechToText.androidNoBluetooth],
      );
      if (!mounted) return;
      if (!available) {
        _voiceNotice(
          isEs
              ? 'El reconocimiento de voz no está disponible en este dispositivo o navegador.'
              : 'Speech recognition is unavailable on this device or browser.',
        );
        return;
      }

      final locales = await _sharedSpeech.locales();
      if (!mounted) return;
      final language = Localizations.localeOf(context).languageCode;
      String? localeId;
      for (final locale in locales) {
        if (locale.localeId.toLowerCase().split(RegExp('[-_]')).first ==
            language) {
          localeId = locale.localeId;
          break;
        }
      }
      _voicePrefix = inputCtrl.text.trimRight();
      _voiceIsSpanish = isEs;
      _speechFailed.value = false;
      _speechStatus.value = '';
      _speechOwner = this;
      final session = ++_voiceSession;
      setState(() => _listening = true);
      await _sharedSpeech.listen(
        listenOptions: SpeechListenOptions(
          localeId: localeId,
          listenFor: const Duration(seconds: 45),
          pauseFor: const Duration(seconds: 3),
          partialResults: true,
          listenMode: ListenMode.dictation,
        ),
        onResult: (result) {
          if (!mounted || _speechOwner != this || session != _voiceSession) {
            return;
          }
          _voiceStartTimeout?.cancel();
          final spoken = result.recognizedWords.trim();
          if (spoken.isEmpty) return;
          final text = [
            if (_voicePrefix.isNotEmpty) _voicePrefix,
            if (spoken.isNotEmpty) spoken,
          ].join(' ');
          inputCtrl.value = TextEditingValue(
            text: text,
            selection: TextSelection.collapsed(offset: text.length),
          );
        },
      );
      // On web, listen() returns before the browser's asynchronous onstart.
      // Keep this session alive so its interim and final results can arrive.
      if (mounted &&
          _speechOwner == this &&
          session == _voiceSession &&
          !_sharedSpeech.isListening &&
          _speechStatus.value.isEmpty) {
        _voiceStartTimeout = Timer(const Duration(seconds: 15), () async {
          if (!mounted || _speechOwner != this || session != _voiceSession) {
            return;
          }
          try {
            await _sharedSpeech.cancel();
          } catch (_) {
            // Release the composer even if the platform cannot cancel startup.
          } finally {
            if (mounted && _speechOwner == this && session == _voiceSession) {
              _finishVoice();
              _voiceNotice(isEs
                  ? 'No se pudo iniciar el dictado. Revisa el permiso del micrófono e inténtalo de nuevo.'
                  : 'Could not start dictation. Check microphone permission and try again.');
            }
          }
        });
      }
    } catch (_) {
      if (mounted) {
        if (_speechOwner == this) {
          _finishVoice();
        } else {
          setState(() => _listening = false);
        }
        _voiceNotice(
          isEs
              ? 'No se pudo iniciar el micrófono. Revisa los permisos e inténtalo de nuevo.'
              : 'Could not start the microphone. Check permissions and try again.',
        );
      }
    } finally {
      if (mounted) setState(() => _startingVoice = false);
    }
  }

  @override
  Widget buildIncomeAmountPromptInput(
    BuildContext context, {
    required ChatMessage promptMessage,
    required ColorScheme cs,
    required AppTypography t,
    required bool isEs,
  }) {
    final sending = runtime.sending;
    return Container(
      padding: const EdgeInsets.fromLTRB(12, 8, 12, 0),
      child: TextField(
        controller: inputCtrl,
        enabled: !sending,
        keyboardType: const TextInputType.numberWithOptions(decimal: true),
        textInputAction: TextInputAction.send,
        onSubmitted: (_) => submitIncomeAmountPrompt(promptMessage),
        decoration: InputDecoration(
          hintText: isEs
              ? 'Escribe el importe, ej. 742,70'
              : 'Enter amount, e.g. 742.70',
          prefixIcon: const Icon(Icons.payments_outlined, size: 18),
          suffixIcon: IconButton(
            tooltip: isEs ? 'Enviar importe' : 'Send amount',
            onPressed:
                sending ? null : () => submitIncomeAmountPrompt(promptMessage),
            icon: const Icon(Icons.send_rounded, size: 18),
          ),
          filled: true,
          fillColor: cs.surface,
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(14),
            borderSide: BorderSide(
              color: cs.outlineVariant.withValues(alpha: 0.45),
            ),
          ),
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(14),
            borderSide: BorderSide(
              color: cs.outlineVariant.withValues(alpha: 0.45),
            ),
          ),
          focusedBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(14),
            borderSide: BorderSide(color: cs.primary, width: 1.4),
          ),
        ),
        style: t.bodySmall.copyWith(
          color: cs.onSurface,
          fontSize: 13,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }

  @override
  Widget buildChatComposer(
    BuildContext context, {
    required ColorScheme cs,
    required AppTypography t,
    required bool isEs,
  }) {
    final sending = runtime.sending;
    final hasText = inputCtrl.text.trim().isNotEmpty;
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 6, 12, 8),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Focus(
            onFocusChange: (focused) {
              if (_composerFocused == focused || !mounted) return;
              setState(() => _composerFocused = focused);
            },
            onKeyEvent: (node, event) {
              if (event is KeyDownEvent &&
                  event.logicalKey == LogicalKeyboardKey.enter &&
                  !HardwareKeyboard.instance.isShiftPressed) {
                if (!sending && !_listening && !_startingVoice) {
                  submitTypedMessage();
                }
                return KeyEventResult.handled;
              }
              return KeyEventResult.ignored;
            },
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 140),
              curve: Curves.easeOut,
              constraints: const BoxConstraints(minHeight: 58, maxHeight: 190),
              decoration:
                  HexoraChatStyle.composer(context, focused: _composerFocused),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Flexible(
                    child: TextField(
                      controller: inputCtrl,
                      focusNode: chatComposerFocusNode,
                      enabled: !sending,
                      readOnly: _listening || _startingVoice,
                      minLines: 1,
                      maxLines: MediaQuery.sizeOf(context).height -
                                  MediaQuery.viewInsetsOf(context).bottom <
                              320
                          ? 2
                          : MediaQuery.sizeOf(context).width < 360
                              ? 3
                              : 5,
                      textInputAction: TextInputAction.newline,
                      decoration: InputDecoration(
                        hintText: isEs
                            ? 'Pregunta algo o pide ayuda con una tarea…'
                            : 'Ask something or get help with a task…',
                        hintMaxLines: 1,
                        filled: false,
                        border: InputBorder.none,
                        enabledBorder: InputBorder.none,
                        focusedBorder: InputBorder.none,
                        disabledBorder: InputBorder.none,
                        errorBorder: InputBorder.none,
                        focusedErrorBorder: InputBorder.none,
                        hintStyle: t.bodySmall.copyWith(
                          color: cs.onSurfaceVariant,
                          fontSize: 14.5,
                        ),
                        contentPadding:
                            const EdgeInsets.fromLTRB(15, 13, 15, 6),
                      ),
                      style: t.bodySmall.copyWith(
                        color: cs.onSurface,
                        fontSize: 14.5,
                      ),
                    ),
                  ),
                  if (widget.voiceEnabled && _listening)
                    Padding(
                      padding: const EdgeInsets.only(left: 15, bottom: 3),
                      child: Align(
                        alignment: Alignment.centerLeft,
                        child: Text(
                          _stoppingVoice
                              ? (isEs
                                  ? 'Terminando el dictado…'
                                  : 'Finishing dictation…')
                              : (isEs
                                  ? 'Escuchando… Toca el micrófono para detener.'
                                  : 'Listening… Tap the microphone to stop.'),
                          style: t.bodySmall.copyWith(
                            color: cs.primary,
                            fontSize: 11,
                          ),
                        ),
                      ),
                    ),
                  Align(
                    alignment: Alignment.centerRight,
                    child: Padding(
                      padding: const EdgeInsets.only(right: 8, bottom: 7),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          if (widget.voiceEnabled)
                            IconButton(
                              tooltip: _listening
                                  ? (isEs
                                      ? 'Detener dictado'
                                      : 'Stop dictation')
                                  : (isEs
                                      ? 'Dictar mensaje'
                                      : 'Dictate message'),
                              onPressed:
                                  sending || _startingVoice || _stoppingVoice
                                      ? null
                                      : () => _toggleVoice(isEs),
                              icon: _startingVoice
                                  ? const SizedBox(
                                      width: 18,
                                      height: 18,
                                      child: CircularProgressIndicator(
                                        strokeWidth: 2,
                                      ),
                                    )
                                  : Icon(_listening
                                      ? Icons.stop_circle_rounded
                                      : Icons.mic_none_rounded),
                              color:
                                  _listening ? cs.error : cs.onSurfaceVariant,
                            ),
                          IconButton(
                            tooltip: isEs ? 'Enviar' : 'Send',
                            onPressed: sending ||
                                    _listening ||
                                    _startingVoice ||
                                    !hasText
                                ? null
                                : submitTypedMessage,
                            icon: sending
                                ? SizedBox(
                                    width: 16,
                                    height: 16,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2,
                                      color: cs.onSurfaceVariant,
                                    ),
                                  )
                                : const Icon(
                                    Icons.arrow_upward_rounded,
                                    size: 19,
                                  ),
                            style: IconButton.styleFrom(
                              fixedSize: const Size(36, 36),
                              minimumSize: const Size(36, 36),
                              maximumSize: const Size(36, 36),
                              padding: EdgeInsets.zero,
                              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                              backgroundColor: hasText
                                  ? cs.primary
                                  : cs.onSurfaceVariant.withValues(alpha: 0.14),
                              foregroundColor:
                                  hasText ? cs.onPrimary : cs.onSurfaceVariant,
                              disabledBackgroundColor:
                                  cs.onSurfaceVariant.withValues(alpha: 0.14),
                              disabledForegroundColor: cs.onSurfaceVariant,
                              shape: const CircleBorder(),
                              animationDuration:
                                  const Duration(milliseconds: 140),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          // Keep guidance outside the input surface so it does not compete
          // with the prompt or create another border.
          Padding(
            padding: const EdgeInsets.only(top: 5),
            child: Text(
              isEs
                  ? 'El asistente IA puede cometer errores. Verifica la información importante.'
                  : 'The AI assistant can make mistakes. Verify important information.',
              textAlign: TextAlign.center,
              style: t.bodySmall.copyWith(
                color: cs.onSurfaceVariant.withValues(alpha: 0.72),
                fontSize: 10.5,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
