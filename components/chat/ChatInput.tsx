import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Mic, Send, Paperclip, Trash2, Play, Pause, Square, Smile, Image as ImageIcon, FileText, Zap, X } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import EmojiPicker, { EmojiClickData } from 'emoji-picker-react';
import { RecordingStatus, QuickReply } from './types';
import { formatTimer } from './utils';
import { useTranslations } from 'next-intl';
import { FilePickerModal } from '../storage/FilePickerModal';
import { HardDrive } from 'lucide-react';

interface ChatInputProps {
  isInternalNote: boolean;
  setIsInternalNote: (val: boolean) => void;
  newMessage: string;
  setNewMessage: (val: string) => void;
  recordingStatus: RecordingStatus;
  recordingTime: number;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onCancelRecording: () => void;
  onSendText: (e: React.FormEvent) => void;
  onSendAudio: () => void;
  onSendAttachment: (file: File) => void;
  audioUrl: string | null;
  isAudioPlaying: boolean;
  toggleAudioPlayback: () => void;
  audioPlayerRef: React.RefObject<HTMLAudioElement>;
  fileInputRef: React.RefObject<HTMLInputElement>;
  handleFileIconClick: (accept: string) => void;
  onEmojiClick: (emojiData: EmojiClickData) => void;
  quickRepliesOpen: boolean;
  setQuickRepliesOpen: (val: boolean) => void;
  showQuickReplySuggestions: boolean;
  setShowQuickReplySuggestions: (val: boolean) => void;
  filteredQuickReplies: QuickReply[];
}

export function ChatInput({
  isInternalNote, setIsInternalNote, newMessage, setNewMessage, recordingStatus, recordingTime,
  onStartRecording, onStopRecording, onCancelRecording, onSendText, onSendAudio, onSendAttachment,
  audioUrl, isAudioPlaying, toggleAudioPlayback, audioPlayerRef,
  fileInputRef, handleFileIconClick, onEmojiClick,
  setQuickRepliesOpen, showQuickReplySuggestions, setShowQuickReplySuggestions, filteredQuickReplies
}: ChatInputProps) {
  const t = useTranslations('Chat');
  const showAudioUi = recordingStatus === 'recording' || recordingStatus === 'review';
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDrivePickerOpen, setIsDrivePickerOpen] = useState(false);
  const [selectedDriveFile, setSelectedDriveFile] = useState<any | null>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
    }
  };

  const cancelAttachment = () => {
    if (previewUrl && !selectedDriveFile) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setSelectedDriveFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const confirmAttachmentSend = () => {
    if (selectedFile) {
      onSendAttachment(selectedFile);
      cancelAttachment();
    } else if (selectedDriveFile) {
      // Create a dummy file object to satisfy the handler if needed, 
      // but the API will need to be refactored to handle drive URLs.
      // For now, let's assume onSendAttachment can take a URL or we handle it specially.
      // We'll pass it as a special object that onSendAttachment will need to distinguish.
      onSendAttachment(selectedDriveFile as any);
      cancelAttachment();
    }
  };

  useEffect(() => {
    return () => {
      if (previewUrl && !selectedDriveFile) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl, selectedDriveFile]);

  const handleDriveFileSelect = (file: any) => {
    setSelectedDriveFile(file);
    setPreviewUrl(file.publicUrl);
    setIsDrivePickerOpen(false);
  };

  if (selectedFile || selectedDriveFile) {
    const isImage = selectedFile ? selectedFile.type.startsWith('image/') : (['jpg', 'jpeg', 'png', 'gif', 'webp'].some(ext => selectedDriveFile.fileName.toLowerCase().endsWith(ext)));
    const isVideo = selectedFile ? selectedFile.type.startsWith('video/') : (['mp4', 'webm', 'ogg'].some(ext => selectedDriveFile.fileName.toLowerCase().endsWith(ext)));
    const fileName = selectedFile ? selectedFile.name : selectedDriveFile.fileName;
    const fileSize = selectedFile ? (selectedFile.size / 1024 / 1024).toFixed(2) : parseFloat(selectedDriveFile.sizeMb).toFixed(2);

    return (
      <div className="flex flex-col w-full bg-card border-t h-full min-h-[300px] relative z-20">
        <div className="flex items-center justify-between px-4 py-2 border-b bg-muted/30">
          <span className="font-medium text-sm">{t('preview_title') || 'Preview'}</span>
          <Button variant="ghost" size="icon" onClick={cancelAttachment}>
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="flex-1 flex items-center justify-center p-4 bg-black/5 dark:bg-black/20 overflow-hidden relative">
          {isImage ? (
            <img src={previewUrl!} alt="Preview" className="max-h-[300px] max-w-full object-contain rounded-md shadow-sm" />
          ) : isVideo ? (
            <video src={previewUrl!} controls className="max-h-[300px] max-w-full rounded-md shadow-sm" />
          ) : (
            <div className="flex flex-col items-center gap-2 p-6 bg-background rounded-lg border shadow-sm">
              <FileText className="h-12 w-12 text-primary" />
              <span className="text-sm font-medium">{fileName}</span>
              <span className="text-xs text-muted-foreground">{fileSize} MB</span>
            </div>
          )}
        </div>

        <div className="p-3 bg-card border-t flex justify-end items-center">
          <Button onClick={confirmAttachmentSend} className="bg-primary hover:bg-primary/90">
            <Send className="h-4 w-4 mr-2 text-white" />
            {t('send_button') || 'Enviar'}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col w-full bg-chat-sidebar px-4 pb-4 pt-2 border-t border-chat-border">
      <div className="flex items-center space-x-6 pb-2">
        <button onClick={() => setIsInternalNote(false)} className={`text-[12px] uppercase font-semibold pb-1 tracking-wider transition-colors ${!isInternalNote ? 'text-primary border-b-2 border-primary' : 'text-chat-text-secondary hover:text-chat-text'}`}>{t('message_text')}</button>
        <button onClick={() => setIsInternalNote(true)} className={`text-[12px] uppercase font-semibold pb-1 tracking-wider transition-colors ${isInternalNote ? 'text-yellow-600 dark:text-yellow-400 border-b-2 border-yellow-600 dark:border-yellow-400' : 'text-chat-text-secondary hover:text-chat-text'}`}>{t('internal_note_text')}</button>
      </div>

      <div className={`flex items-end p-3 px-4 gap-2 rounded-[12px] border transition-all duration-300 focus-within:ring-2 focus-within:ring-primary/20 ${isInternalNote ? 'bg-yellow-500/10 dark:bg-yellow-500/5 border-yellow-500/30' : 'bg-chat-bg border-chat-border'} min-h-[60px]`}>
        <input type="file" ref={fileInputRef} onChange={handleFileSelect} className="hidden" />

        {!showAudioUi ? (
          <>
            <Button variant="ghost" size="icon" className="h-[32px] w-[32px] rounded-lg text-chat-text-secondary hover:bg-primary/10 hover:text-primary transition-colors mb-1 shrink-0" onClick={() => setQuickRepliesOpen(true)}>
              <Zap className="h-[18px] w-[18px]" />
            </Button>

            {!isInternalNote && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-[32px] w-[32px] rounded-lg text-chat-text-secondary hover:bg-primary/10 hover:text-primary transition-colors mb-1 shrink-0">
                    <Paperclip className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="mb-1 w-56">
                  <DropdownMenuItem onClick={() => handleFileIconClick("image/*,video/*")}><ImageIcon className="mr-2 h-4 w-4" /><span>{t('photos_videos_item')}</span></DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleFileIconClick(".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.rar,.txt,.csv,.stl")}><FileText className="mr-2 h-4 w-4" /><span>{t('document_item2')}</span></DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setIsDrivePickerOpen(true)} className="text-primary font-medium"><HardDrive className="mr-2 h-4 w-4 text-primary" /><span>Select from Drive</span></DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            <Popover>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="icon" className="h-[32px] w-[32px] rounded-lg text-chat-text-secondary hover:bg-primary/10 hover:text-primary transition-colors mb-1 shrink-0"><Smile className="h-4 w-4" /></Button>
              </PopoverTrigger>
              <PopoverContent side="top" align="start" className="w-full p-0 border-none shadow-none bg-transparent">
                <EmojiPicker onEmojiClick={onEmojiClick} />
              </PopoverContent>
            </Popover>
          </>
        ) : (
          <Button variant="ghost" size="icon" className="h-[32px] w-[32px] rounded-lg text-chat-text-secondary hover:bg-destructive/10 hover:text-destructive transition-colors mb-1 shrink-0" onClick={onCancelRecording}>
            <Trash2 className="h-4 w-4" />
          </Button>
        )}

        <div className="flex-1 relative flex items-center">
          {!showAudioUi ? (
            <>
              {showQuickReplySuggestions && (
                <div className="absolute bottom-full mb-2 left-0 w-full bg-popover border shadow-lg rounded-md max-h-48 overflow-y-auto z-50">
                  {filteredQuickReplies.map(qr => (
                    <div
                      key={qr.id}
                      className="p-2 hover:bg-muted cursor-pointer text-sm border-b last:border-0"
                      onClick={() => {
                        setNewMessage(qr.content);
                        setShowQuickReplySuggestions(false);
                      }}
                    >
                      <span className="font-bold text-primary mr-2">/{qr.shortcut}</span>
                      <span className="text-muted-foreground truncate">{qr.content}</span>
                    </div>
                  ))}
                </div>
              )}

              <Textarea
                placeholder={isInternalNote ? t('add_internal_note_placeholder') : t('type_message_placeholder')}
                className={`min-h-[44px] max-h-[120px] resize-none py-2.5 px-2 border-0 shadow-none bg-transparent focus-visible:ring-0 text-[14px] leading-relaxed text-chat-text ${isInternalNote ? 'placeholder:text-yellow-700/50 dark:placeholder:text-yellow-500/50 text-yellow-900 dark:text-yellow-100' : 'placeholder:text-chat-text-tertiary'}`}
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    onSendText(e);
                  }
                }}
              />
            </>
          ) : (
            <div className="flex flex-1 items-center gap-3 h-[42px] px-4 bg-background rounded-full border shadow-sm w-full mb-1">
              {recordingStatus === 'recording' ? (
                <>
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-600"></span>
                  </span>
                  <span className="font-mono text-red-600 font-medium text-sm min-w-[40px]">{formatTimer(recordingTime)}</span>
                  <span className="text-xs text-muted-foreground animate-pulse hidden sm:inline">{t('recording_status_text')}</span>
                </>
              ) : (
                <>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-foreground hover:bg-muted rounded-full shrink-0" onClick={toggleAudioPlayback}>
                    {isAudioPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current ml-0.5" />}
                  </Button>

                  {audioUrl && <audio ref={audioPlayerRef} src={audioUrl} className="hidden" />}

                  <div className="flex-1 h-1 bg-muted rounded-full overflow-hidden mx-2">
                    <div className={`h-full bg-primary ${isAudioPlaying ? 'animate-progress' : 'w-full'}`} style={{ width: '100%' }}></div>
                  </div>

                  <span className="text-xs text-muted-foreground font-mono min-w-[35px] text-right">{formatTimer(recordingTime)}</span>
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 mb-1 mr-1">
          {!showAudioUi ? (
            newMessage.trim() ? (
              <Button onClick={onSendText} size="icon" className={`rounded-full h-[36px] w-[36px] flex-shrink-0 transition-all duration-150 hover:scale-105 active:scale-95 text-white ${isInternalNote ? 'bg-gradient-to-tr from-yellow-500 to-amber-500 hover:from-yellow-600 hover:to-amber-600' : 'bg-primary'}`}>
                <Send className="h-4 w-4 ml-0.5" />
              </Button>
            ) : (
              !isInternalNote && (
                <Button variant="ghost" size="icon" className="h-[32px] w-[32px] rounded-lg text-chat-text-secondary hover:bg-primary/10 hover:text-primary transition-colors mb-1 shrink-0" onClick={onStartRecording}>
                  <Mic className="h-4 w-4" />
                </Button>
              )
            )
          ) : (
            recordingStatus === 'recording' ? (
              <Button variant="destructive" size="icon" className="h-[36px] w-[36px] text-white rounded-full flex-shrink-0 active:scale-95 transition-all" onClick={onStopRecording}>
                <Square className="h-3 w-3 fill-current" />
              </Button>
            ) : (
              <Button size="icon" className="h-[36px] w-[36px] bg-primary text-white rounded-full flex-shrink-0 hover:scale-105 active:scale-95 transition-all" onClick={onSendAudio}>
                <Send className="h-4 w-4 ml-0.5" />
              </Button>
            )
          )}
        </div>
        <FilePickerModal
          isOpen={isDrivePickerOpen}
          onClose={() => setIsDrivePickerOpen(false)}
          onSelect={handleDriveFileSelect}
        />
      </div>
    </div>
  );
}