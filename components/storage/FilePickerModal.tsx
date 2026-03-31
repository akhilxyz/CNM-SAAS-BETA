'use client';

import React, { useState } from 'react';
import useSWR from 'swr';
import {
    Search,
    File as FileIcon,
    Image as ImageIcon,
    Video as VideoIcon,
    FileText,
    Check,
    Loader2,
    X
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';

const fetcher = (url: string) => fetch(url).then((res) => res.json());

interface StorageFile {
    id: string;
    fileName: string;
    gcsPath: string;
    sizeMb: string;
    createdAt: string;
    publicUrl: string;
    mimeType?: string;
}

interface FilePickerModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSelect: (file: StorageFile) => void;
}

export function FilePickerModal({ isOpen, onClose, onSelect }: FilePickerModalProps) {
    const { data, isLoading } = useSWR('/api/files/list', fetcher);
    const [searchTerm, setSearchTerm] = useState('');

    const files = data?.files || [];
    const filteredFiles = files.filter((file: StorageFile) =>
        file.fileName.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const getFileIcon = (fileName: string) => {
        const ext = fileName.split('.').pop()?.toLowerCase();
        if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext || '')) return <ImageIcon className="h-4 w-4" />;
        if (['mp4', 'webm', 'ogg'].includes(ext || '')) return <VideoIcon className="h-4 w-4" />;
        return <FileText className="h-4 w-4" />;
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="sm:max-w-[600px] max-h-[80vh] flex flex-col p-0 overflow-hidden">
                <DialogHeader className="p-6 pb-2 border-b">
                    <DialogTitle className="flex justify-between items-center">
                        Select from Drive
                    </DialogTitle>
                </DialogHeader>

                <div className="p-4 border-b bg-muted/30">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search files..."
                            className="pl-9 bg-background"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>

                <div className="flex-1 overflow-auto min-h-[300px]">
                    {isLoading ? (
                        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                            <Loader2 className="h-8 w-8 animate-spin mb-2" />
                            <p>Loading your files...</p>
                        </div>
                    ) : filteredFiles.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                            <FileIcon className="h-12 w-12 mb-4 opacity-20" />
                            <p>{searchTerm ? 'No files match your search' : 'No files found in your Drive'}</p>
                        </div>
                    ) : (
                        <Table>
                            <TableHeader className="sticky top-0 bg-background z-10 shadow-sm">
                                <TableRow>
                                    <TableHead>File Name</TableHead>
                                    <TableHead>Size</TableHead>
                                    <TableHead>Date</TableHead>
                                    <TableHead className="text-right">Action</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredFiles.map((file: StorageFile) => (
                                    <TableRow key={file.id} className="cursor-pointer hover:bg-muted/50" onClick={() => onSelect(file)}>
                                        <TableCell className="font-medium">
                                            <div className="flex items-center gap-2 max-w-[250px] truncate">
                                                {getFileIcon(file.fileName)}
                                                <span className="truncate">{file.fileName}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-xs text-muted-foreground">
                                            {parseFloat(file.sizeMb).toFixed(2)} MB
                                        </TableCell>
                                        <TableCell className="text-xs text-muted-foreground">
                                            {new Date(file.createdAt).toLocaleDateString()}
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <Button size="sm" variant="ghost" className="h-8 text-primary hover:text-primary hover:bg-primary/10">
                                                Select
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    )}
                </div>

                <div className="p-4 border-t bg-muted/10 flex justify-end">
                    <Button variant="outline" size="sm" onClick={onClose}>
                        Close
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
