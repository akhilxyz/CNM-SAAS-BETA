import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Mic, CheckCheck, Check, Loader2, FileText, User, MapPin, CornerUpLeft, Download, FilePenLine, MousePointerClick, Info, Bot, Zap, AlertCircle } from 'lucide-react';
import { CustomAudioPlayer } from '@/components/ui/custom-audio-player';
import { Message } from './types';
import { formatBytes } from './utils';
import { useTranslations } from 'next-intl';

function ReadReceipt({ status, isInternal, isMeTextWhite }: { status?: string | null, isInternal?: boolean, isMeTextWhite?: boolean }) {
  if (isInternal) return null;
  // On outgoing (primary color) bubbles use high-opacity white so ticks are clearly visible
  const readColor = isMeTextWhite ? 'text-white' : 'text-blue-500 dark:text-blue-400';
  const defaultColor = isMeTextWhite ? '[color:rgba(255,255,255,0.85)]' : 'text-muted-foreground';

  if (status === 'read') return <CheckCheck className={`h-3.5 w-3.5 ${readColor}`} style={isMeTextWhite ? { color: 'rgba(255,255,255,0.85)' } : {}} />;
  if (status === 'delivered') return <CheckCheck className={`h-3.5 w-3.5`} style={{ color: isMeTextWhite ? 'rgba(255,255,255,0.85)' : undefined }} />;
  if (status === 'sent') return <Check className={`h-3.5 w-3.5`} style={{ color: isMeTextWhite ? 'rgba(255,255,255,0.85)' : undefined }} />;
  if (status === 'sending') return <Loader2 className={`h-3 w-3 animate-spin`} style={{ color: isMeTextWhite ? 'rgba(255,255,255,0.85)' : undefined }} />;
  if (status === 'failed') return <AlertCircle className="h-3.5 w-3.5 text-red-300" />;
  return <Check className={`h-3.5 w-3.5`} style={{ color: isMeTextWhite ? 'rgba(255,255,255,0.85)' : undefined }} />;
}

function QuotedMessagePreview({ quotedJson }: { quotedJson: string | null }) {
  const t = useTranslations('Chat');
  if (!quotedJson) return null;
  let quotedData: any = null;
  try { quotedData = JSON.parse(quotedJson); } catch (e) { return <p className="text-sm text-foreground line-clamp-2">{quotedJson}</p>; }
  if (!quotedData) return null;

  if (quotedData.messageType === 'imageMessage' && quotedData.mediaUrl) {
    return (<div className="flex items-center gap-2 min-h-[40px]"><img src={quotedData.mediaUrl} alt="Reply" className="h-10 w-10 rounded object-cover" /><p className="text-sm text-foreground line-clamp-2">{quotedData.text || t('image_item')}</p></div>);
  }
  if (quotedData.messageType === 'videoMessage' && quotedData.mediaUrl) {
    return (<div className="flex items-center gap-2 min-h-[40px]"><video src={quotedData.mediaUrl} className="h-10 w-10 rounded object-cover bg-background" /><p className="text-sm text-foreground line-clamp-2">{quotedData.text || t('video_item')}</p></div>);
  }
  if (quotedData.messageType === 'stickerMessage' && quotedData.mediaUrl) {
    return (<div className="flex items-center gap-2 min-h-[40px]"><img src={quotedData.mediaUrl} alt="Reply Sticker" className="h-10 w-10 object-contain" /><p className="text-sm text-foreground line-clamp-2">{t('sticker_item')}</p></div>);
  }
  if (quotedData.messageType === 'audioMessage') {
    return (<div className="flex items-center gap-2 text-foreground min-h-[40px]"><Mic className="h-4 w-4 flex-shrink-0" /><p className="text-sm line-clamp-2">{t('audio_item')}</p></div>);
  }
  if (quotedData.messageType === 'documentMessage') {
    return (<div className="flex items-center gap-2 text-foreground min-h-[40px]"><FileText className="h-4 w-4 flex-shrink-0" /><p className="text-sm line-clamp-2">{quotedData.text || t('document_item')}</p></div>);
  }
  return <p className="text-sm text-foreground line-clamp-2">{quotedData.text || t('message_item')}</p>;
}

const FormattedText = ({ text, highlight }: { text: string, highlight: string }) => {
  if (!text) return null;
  const parts = highlight.trim() ? text.split(new RegExp(`(${highlight})`, 'gi')) : [text];
  return (
    <span className="whitespace-pre-wrap break-words">
      {parts.map((part, i) => {
        const isHighlight = highlight.trim() && part.toLowerCase() === highlight.toLowerCase();
        const formatParts = part.split(/(\*.*?\*|_.*?_)/g);
        return (
          <span key={i} className={isHighlight ? "bg-yellow-300 dark:bg-yellow-700 text-black dark:text-white" : ""}>
            {formatParts.map((subPart, j) => {
              if (subPart.startsWith('*') && subPart.endsWith('*') && subPart.length > 2) return <strong key={j}>{subPart.slice(1, -1)}</strong>;
              if (subPart.startsWith('_') && subPart.endsWith('_') && subPart.length > 2) return <em key={j}>{subPart.slice(1, -1)}</em>;
              return subPart;
            })}
          </span>
        );
      })}
    </span>
  );
};

function InteractiveMessage({ text, metadataJson }: { text: string, metadataJson: string | null }) {
  const t = useTranslations('Chat');
  let interactive: any = null;
  try {
    if (metadataJson) interactive = JSON.parse(metadataJson);
  } catch (e) { }

  return (
    <div className="flex flex-col gap-2 min-w-[200px]">
      <p className="text-sm text-foreground whitespace-pre-wrap">{text}</p>

      {interactive?.footer && (
        <p className="text-xs text-muted-foreground">{interactive.footer.text}</p>
      )}

      <div className="flex flex-col gap-2 mt-1 w-full">
        {interactive?.type === 'button' && interactive.action?.buttons?.map((btn: any, idx: number) => (
          <div key={idx} className="bg-background/50 border border-border/50 rounded-md p-2 text-center text-sm font-medium text-primary shadow-sm">
            {btn.reply?.title}
          </div>
        ))}

        {interactive?.type === 'list' && (
          <div className="bg-background/50 border border-border/50 rounded-md overflow-hidden shadow-sm">
            <div className="p-2 text-center text-sm font-medium text-primary border-b border-border/50">
              {interactive.action?.button || t('menu_item')}
            </div>
            {interactive.action?.sections?.map((section: any, sIdx: number) => (
              <div key={sIdx} className="p-2">
                {section.title && <p className="text-xs font-bold text-muted-foreground mb-1">{section.title}</p>}
                {section.rows?.map((row: any, rIdx: number) => (
                  <div key={rIdx} className="text-xs p-1.5 hover:bg-muted rounded cursor-default">
                    <span className="font-medium block">{row.title}</span>
                    {row.description && <span className="text-muted-foreground text-[10px]">{row.description}</span>}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface MessageBubbleProps {
  msg: Message;
  onMediaClick: (messageId: string) => void;
  onReply: (message: Message) => void;
  searchQuery: string;
}

export function MessageBubble({ msg, onMediaClick, onReply, searchQuery }: MessageBubbleProps) {
  const t = useTranslations('Chat');
  if (msg.messageType === 'system') {
    return (
      <div className="flex justify-center my-3">
        <div className="flex items-center gap-2 bg-muted/50 px-3 py-1 rounded-full text-xs text-muted-foreground border border-border/50 shadow-sm">
          <Info className="h-3 w-3" />
          <span>{msg.text}</span>
        </div>
      </div>
    );
  }

  const isMe = msg.fromMe;
  const isInternal = msg.isInternal;
  const isAi = msg.isAi;
  const isAutomation = msg.isAutomation;

  const time = new Date(msg.timestamp).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: false });
  const [isHovered, setIsHovered] = useState(false);

  let bubbleColor = isMe
    ? 'bg-primary'
    : 'bg-white dark:bg-[#2A2F3E] text-chat-text';
  let borderColor = isMe ? '' : 'border border-chat-border dark:border-white/5';
  let isMeTextWhite = isMe && !isInternal && !isAi && !isAutomation;

  // Light-mode shadow for outgoing; dark-mode adds depth + inset border
  const outgoingShadow = [
    '0 1px 3px rgba(0,0,0,0.12)',
  ];
  const outgoingShadowDark = [
    '0 2px 8px rgba(0,0,0,0.4)',
    'inset 0 0 0 1px rgba(255,255,255,0.08)',
  ];

  if (isInternal) {
    bubbleColor = 'bg-yellow-500/10 dark:bg-yellow-500/5 text-foreground';
    borderColor = 'border border-yellow-500/20';
  } else if (isAi) {
    bubbleColor = 'bg-purple-500/10 dark:bg-purple-500/5 text-foreground';
    borderColor = 'border border-purple-500/20';
  } else if (isAutomation) {
    bubbleColor = 'bg-blue-500/10 dark:bg-blue-500/5 text-foreground';
    borderColor = 'border border-blue-500/20';
  }

  const renderTemplateButtons = (templateJson: any) => {
    const template = templateJson?.hydratedTemplate;
    if (!template || !template.hydratedButtons) return null;

    return (
      <div className="flex flex-col gap-1.5 mt-2 w-full border-t border-white/20 pt-2">
        {template.hydratedButtons.map((btn: any, idx: number) => {
          let label = '';
          if (btn.quickReplyButton) {
            label = btn.quickReplyButton.displayText;
          } else if (btn.urlButton) {
            label = btn.urlButton.displayText;
          } else if (btn.callButton) {
            label = btn.callButton.displayText;
          }

          return (
            <p key={idx} style={{ color: 'rgba(255,255,255,0.9)', fontSize: '13px', fontWeight: 500, textAlign: 'center', margin: 0 }}>
              {label}
            </p>
          );
        })}
      </div>
    );
  };

  const renderContent = () => {
    if ((msg.messageType === 'interactiveMessage' || msg.messageType === 'buttonsMessage' || msg.messageType === 'listMessage') && msg.quotedMessageText) {
      return <InteractiveMessage text={msg.text || ''} metadataJson={msg.quotedMessageText} />;
    }
    const isVideo = msg.messageType === 'videoMessage' || (msg.messageType !== 'templateMessage' && msg.mediaMimetype && msg.mediaMimetype.startsWith('video/'));
    const isImage = !isVideo && (msg.messageType === 'imageMessage' || (msg.messageType !== 'templateMessage' && msg.mediaMimetype && msg.mediaMimetype.startsWith('image/')));
    const isAudio = msg.messageType === 'audioMessage' || (msg.messageType !== 'templateMessage' && msg.mediaMimetype && msg.mediaMimetype.startsWith('audio/'));
    const isDocument = msg.messageType === 'documentMessage' || (!isVideo && !isImage && !isAudio && msg.messageType !== 'templateMessage' && msg.mediaUrl);

    if (isAudio && msg.mediaUrl) {
      return (
        <div className="flex flex-col gap-1">
          <CustomAudioPlayer src={msg.mediaUrl} isMe={isMe} />
          {(msg.mediaCaption || msg.text) && (
            <p className={isMeTextWhite ? "text-sm text-white px-1 pb-1" : "text-sm text-foreground px-1 pb-1"}>
              <FormattedText text={(msg.mediaCaption || msg.text)!} highlight={searchQuery} />
            </p>
          )}
        </div>
      );
    }

    if (msg.messageType === 'stickerMessage' && msg.mediaUrl) {
      return (
        <div className="flex flex-col gap-1 p-1">
          <img
            src={msg.mediaUrl}
            alt="Sticker"
            className="rounded-lg max-w-[150px] max-h-[150px] object-contain cursor-pointer"
            onClick={() => onMediaClick(msg.id)}
          />
        </div>
      );
    }

    if (isVideo && msg.mediaUrl) {
      return (
        <div className="flex flex-col gap-1">
          <div className="relative">
            <video
              controls={msg.status !== 'sending'}
              preload="metadata"
              playsInline
              src={msg.mediaUrl}
              className={`rounded-lg max-w-xs max-h-60 cursor-pointer bg-black/10 ${msg.status === 'sending' ? 'opacity-50' : ''}`}
              onClick={(e) => {
                if (msg.status === 'sending') return;
                e.preventDefault();
                onMediaClick(msg.id);
              }}
            >
              <a href={msg.mediaUrl}>{t('download_video_text')}</a>
            </video>
            {msg.status === 'sending' && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="bg-black/40 rounded-full p-3 backdrop-blur-sm">
                  <Loader2 className="h-8 w-8 text-white animate-spin" />
                </div>
              </div>
            )}
            {msg.status === 'failed' && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="bg-destructive/80 rounded-full p-2">
                  <AlertCircle className="h-8 w-8 text-white" />
                </div>
              </div>
            )}
          </div>
          {(msg.mediaCaption || msg.text) && (
            <p className="text-sm text-foreground px-1 pb-1">
              <FormattedText text={(msg.mediaCaption || msg.text)!} highlight={searchQuery} />
            </p>
          )}
        </div>
      );
    }

    if (isImage && msg.mediaUrl) {
      return (
        <div className="flex flex-col gap-1">
          <div className="relative">
            <img
              src={msg.mediaUrl}
              alt={msg.mediaCaption || 'Image'}
              className={`rounded-lg max-w-xs max-h-60 object-contain cursor-pointer ${msg.status === 'sending' ? 'opacity-50 grayscale-[0.5]' : ''}`}
              onClick={() => msg.status !== 'sending' && onMediaClick(msg.id)}
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            {msg.status === 'sending' && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="bg-black/40 rounded-full p-3 backdrop-blur-sm">
                  <Loader2 className="h-8 w-8 text-white animate-spin" />
                </div>
              </div>
            )}
            {msg.status === 'failed' && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="bg-destructive/80 rounded-full p-2">
                  <AlertCircle className="h-8 w-8 text-white" />
                </div>
              </div>
            )}
          </div>
          {(msg.mediaCaption || msg.text) && (
            <p className={isMeTextWhite ? "text-sm text-white px-1 pb-1" : "text-sm text-foreground px-1 pb-1"}>
              <FormattedText text={(msg.mediaCaption || msg.text)!} highlight={searchQuery} />
            </p>
          )}
        </div>
      );
    }

    if (isDocument && msg.messageType !== 'text' && msg.messageType !== 'conversation' && msg.messageType !== 'extendedTextMessage' && msg.mediaUrl) {
      const fileName = msg.text || 'Document';
      const fileSize = formatBytes(msg.mediaFileLength ?? null);
      const fileExtension = fileName.split('.').pop()?.toUpperCase() || '';
      return (
        <div className="flex flex-col gap-1">
          <div className="flex items-center p-2 rounded-lg bg-muted/50 min-w-[250px]">
            <div className="flex-shrink-0 mr-3"><FileText className="h-8 w-8 text-muted-foreground" /></div>
            <div className="flex-1 min-w-0 mr-2">
              <p className="text-sm font-medium text-foreground truncate" title={fileName}>
                <FormattedText text={fileName} highlight={searchQuery} />
              </p>
              <p className="text-xs text-muted-foreground">{fileExtension}{fileSize ? ` 窶｢ ${fileSize}` : ''}</p>
            </div>
            <a
              href={msg.status === 'sending' ? undefined : msg.mediaUrl}
              download={fileName}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex-shrink-0 p-1.5 rounded-full hover:bg-muted/80 text-muted-foreground ${msg.status === 'sending' ? 'cursor-not-allowed opacity-50' : ''}`}
              title={t('download_file_text')}
              onClick={(e) => msg.status === 'sending' && e.preventDefault()}
            >
              {msg.status === 'sending' ? <Loader2 className="h-5 w-5 animate-spin" /> : (msg.status === 'failed' ? <AlertCircle className="h-5 w-5 text-destructive" /> : <Download className="h-5 w-5" />)}
            </a>
          </div>
          {(msg.mediaCaption || (msg.text && msg.text !== fileName)) && (
            <p className={isMeTextWhite ? "text-sm text-white px-1 mt-1" : "text-sm text-foreground px-1 mt-1"}>
              <FormattedText text={(msg.mediaCaption || msg.text)!} highlight={searchQuery} />
            </p>
          )}
        </div>
      );
    }

    if (msg.messageType === 'templateMessage') {
      let templateData = null;
      try {
        if (msg.quotedMessageText && msg.quotedMessageText.includes('hydratedTemplate')) {
          templateData = JSON.parse(msg.quotedMessageText);
        }
      } catch (e) { }

      const contentText = templateData?.hydratedTemplate?.hydratedContentText || msg.text || '';
      const isTemplateVideo = msg.mediaMimetype && msg.mediaMimetype.startsWith('video/');
      const isTemplateImage = msg.mediaMimetype && msg.mediaMimetype.startsWith('image/');

      return (
        <div className="flex flex-col gap-1 min-w-[200px]">
          {msg.mediaUrl && isTemplateVideo && (
            <video
              controls
              preload="metadata"
              playsInline
              src={msg.mediaUrl}
              className="rounded-lg max-w-xs max-h-60 cursor-pointer bg-black/10 mb-2"
              onClick={(e) => { e.preventDefault(); onMediaClick(msg.id); }}
            />
          )}
          {msg.mediaUrl && isTemplateImage && (
            <img
              src={msg.mediaUrl}
              alt="Template Media"
              className="rounded-lg max-w-xs max-h-60 object-contain cursor-pointer mb-2"
              onClick={() => onMediaClick(msg.id)}
            />
          )}

          <p className={isMeTextWhite ? "text-sm text-white whitespace-pre-wrap" : "text-sm text-foreground whitespace-pre-wrap"}>
            <FormattedText text={contentText} highlight={searchQuery} />
          </p>

          {templateData?.hydratedTemplate?.hydratedFooterText && (
            <p className="text-xs text-muted-foreground mt-1">{templateData.hydratedTemplate.hydratedFooterText}</p>
          )}

          {templateData && renderTemplateButtons(templateData)}
        </div>
      );
    }

    if (msg.messageType === 'templateButtonReplyMessage') {
      return (
        <div className="flex flex-col">
          <div className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
            <MousePointerClick className="h-3 w-3" /> {t('selected_option_text')}
          </div>
          <p className={isMeTextWhite ? "text-sm text-white font-medium" : "text-sm text-foreground font-medium"}>
            <FormattedText text={msg.text || ''} highlight={searchQuery} />
          </p>
        </div>
      );
    }

    if (msg.messageType === 'contactMessage' && msg.contactName) {
      return (
        <div className="flex items-center p-2 rounded-lg bg-muted/50 min-w-[200px]">
          <div className="flex-shrink-0 mr-3 p-2 bg-muted rounded-full"><User className="h-6 w-6 text-muted-foreground" /></div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate" title={msg.contactName}>{msg.contactName}</p>
            <p className="text-xs text-muted-foreground">{t('contact_item')}</p>
          </div>
        </div>
      );
    }

    if (msg.messageType === 'locationMessage' && msg.locationLatitude) {
      const lat = parseFloat(msg.locationLatitude); const lon = parseFloat(msg.locationLongitude!);
      const mapsUrl = `http://googleusercontent.com/maps.google.com/?q=${lat},${lon}`;
      return (
        <div className="p-2 rounded-lg bg-muted/50 min-w-[200px]">
          <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="flex items-center group">
            <div className="flex-shrink-0 mr-3 p-2 bg-primary/10 rounded-full group-hover:bg-primary/20 transition-colors"><MapPin className="h-6 w-6 text-primary" /></div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-primary group-hover:underline truncate">{msg.locationName || t('location_item')}</p>
              <p className="text-xs text-muted-foreground">{t('open_map_text')}</p>
            </div>
          </a>
        </div>
      );
    }

    if (msg.text) {
      return <FormattedText text={msg.text} highlight={searchQuery} />;
    }

    return <p className="text-muted-foreground italic text-xs">[{msg.messageType || t('unsupported_message')}]</p>;
  };

  return (
    <div
      className={`flex mb-1.5 group ${isMe ? 'justify-end' : 'justify-start'} animate-bubble-in`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div
        className={[
          'relative max-w-[65%]',
          bubbleColor,
          borderColor,
          // outgoing: dark-mode adds border for depth
          isMeTextWhite ? 'dark:border dark:border-white/10 bubble-out-shadow' : 'bubble-in-shadow',
        ].join(' ')}
        style={isMeTextWhite ? {
          borderRadius: '4px 18px 18px 18px',
          padding: '10px 14px 8px 14px',
        } : {
          borderRadius: '18px 18px 18px 4px',
          padding: '10px 14px 8px 14px',
        }}
      >
        {/* Type labels for internal/AI/automation notes only — NOT for regular outgoing messages */}

        {/* Non-outgoing type labels (internal / AI / automation) */}
        {isInternal && (
          <div className="flex items-center gap-1 mb-2 text-xs text-yellow-700 dark:text-yellow-400 font-semibold">
            <FilePenLine className="h-3 w-3" /> {t('internal_note_title')}
          </div>
        )}
        {isAi && (
          <div className="flex items-center gap-1 mb-2 text-xs text-purple-700 dark:text-purple-400 font-semibold">
            <Bot className="h-3 w-3" /> {t('ai_agent_title')}
          </div>
        )}
        {isAutomation && (
          <div className="flex items-center gap-1 mb-2 text-xs text-blue-700 dark:text-blue-400 font-semibold">
            <Zap className="h-3 w-3" /> {t('automation_title')}
          </div>
        )}

        {/* Reply button */}
        {isHovered && !msg.id.startsWith('temp_') && !isInternal && (
          <Button
            variant="ghost"
            size="icon"
            className={`absolute top-1 h-7 w-7 rounded-full bg-chat-sidebar/90 backdrop-blur hover:bg-chat-hover border border-chat-border ${isMe ? '-left-8' : '-right-8'}`}
            onClick={() => onReply(msg)}
          >
            <CornerUpLeft className="h-4 w-4 text-foreground" />
          </Button>
        )}

        {/* Quoted message — excluded for templateMessage since quotedMessageText holds template JSON, not a real reply */}
        {msg.quotedMessageText &&
          msg.messageType !== 'templateMessage' &&
          !msg.messageType?.includes('interactive') &&
          !msg.messageType?.includes('buttons') &&
          !msg.messageType?.includes('list') && (
            <div
              className={`p-2 mb-2 rounded-lg ${isMeTextWhite ? 'border-l-2 border-white/60' : 'border-l-2 border-primary bg-chat-hover'}`}
              style={isMeTextWhite ? { background: 'rgba(0,0,0,0.15)' } : undefined}
            >
              <QuotedMessagePreview quotedJson={msg.quotedMessageText} />
            </div>
          )}

        {/* Body — force white text with subtle lift on outgoing */}
        <div
          style={isMeTextWhite ? {
            color: '#FFFFFF',
            fontSize: '14px',
            lineHeight: '1.6',
            fontWeight: 400,
            textShadow: '0 1px 1px rgba(0,0,0,0.1)',
          } : undefined}
        >
          {renderContent()}
        </div>

        {/* Footer: timestamp + tick */}
        <div
          className="flex justify-end items-center gap-1 mt-1.5"
          style={isMeTextWhite ? { color: 'rgba(255,255,255,0.85)' } : undefined}
        >
          <span
            className={isMeTextWhite ? '' : 'text-[11px] text-chat-text-tertiary'}
            style={isMeTextWhite ? { fontSize: '11px', lineHeight: 1 } : undefined}
          >
            {time}
          </span>
          {isMe && (
            <ReadReceipt status={msg.status} isInternal={isInternal} isMeTextWhite={isMeTextWhite} />
          )}
        </div>
      </div>
    </div>
  );
}