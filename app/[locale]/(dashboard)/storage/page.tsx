'use client';

import React, { useState, useRef } from 'react';
import useSWR, { mutate } from 'swr';
import { HardDrive, Upload, Trash2, Download, AlertCircle, File as FileIcon, Copy, Eye, PlusCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { toast } from 'sonner';
import { Progress } from '@/components/ui/progress';
import { StorageRequestSection, BuyStorageSection } from '@/components/storage/StorageAddonSections';

const fetcher = async (url: string) => {
    const res = await fetch(url);
    if (!res.ok) {
        let err = new Error('An error occurred while fetching the data.');
        try { const data = await res.json(); if (data.error) err.message = data.error; } catch (e) { }
        throw err;
    }
    return res.json();
};

interface StorageFile {
    id: string;
    fileName: string;
    gcsPath: string;
    sizeMb: string;
    createdAt: string;
    downloadUrl: string | null;
    publicUrl: string;
    user?: {
        name: string;
        email: string;
    };
}

interface StorageData {
    files: StorageFile[];
    storageUsedMb: string;
    storageLimitMb: number;
}

export default function StoragePage() {
    const { data, error, isLoading } = useSWR<StorageData>('/api/files/list', fetcher);
    const [uploading, setUploading] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [previewFile, setPreviewFile] = useState<{ url: string; type: 'image' | 'video'; name: string } | null>(null);

    const handleViewFile = (file: StorageFile) => {
        const url = file.publicUrl || file.downloadUrl;
        if (!url) return;

        const ext = file.fileName.split('.').pop()?.toLowerCase() || '';
        if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext)) {
            setPreviewFile({ url, type: 'image', name: file.fileName });
        } else if (['mp4', 'webm', 'ogg'].includes(ext)) {
            setPreviewFile({ url, type: 'video', name: file.fileName });
        } else {
            window.open(url, '_blank', 'noopener,noreferrer');
        }
    };
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleUploadClick = () => {
        fileInputRef.current?.click();
    };

    const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        setUploading(true);
        const formData = new FormData();
        formData.append('file', file);

        try {
            const resp = await fetch('/api/files/upload', {
                method: 'POST',
                body: formData,
            });

            const result = await resp.json();
            if (!resp.ok) {
                throw new Error(result.error || 'Failed to upload file');
            }

            toast.success('File uploaded successfully');
            mutate('/api/files/list');
        } catch (err: any) {
            toast.error(err.message || 'Failed to upload file');
        } finally {
            setUploading(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        }
    };

    const handleCopyUrl = (url: string) => {
        navigator.clipboard.writeText(url);
        toast.success('Public link copied to clipboard');
    };

    const handleDelete = async (fileId: string) => {
        if (!confirm('Are you sure you want to delete this file? This cannot be undone.')) return;

        setDeletingId(fileId);
        try {
            const resp = await fetch(`/api/files/delete?fileId=${fileId}`, {
                method: 'DELETE',
            });
            const result = await resp.json();

            if (!resp.ok) {
                throw new Error(result.error || 'Failed to delete file');
            }

            toast.success('File deleted successfully');
            mutate('/api/files/list');
        } catch (err: any) {
            toast.error(err.message || 'Failed to delete file');
        } finally {
            setDeletingId(null);
        }
    };

    const used = data ? parseFloat(data.storageUsedMb) : 0;
    const limit = data ? data.storageLimitMb : 0;
    const usagePercentage = limit > 0 ? Math.min(100, (used / limit) * 100) : 0;

    return (
        <div className="flex-1 space-y-6 p-4 md:p-8 pt-6">
            {error && (
                <div className="flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
                    <AlertCircle className="h-5 w-5 shrink-0" />
                    <div>
                        <p className="font-medium">Could not load file list</p>
                        <p className="text-sm mt-0.5">{error.message || 'Ensure you are on a paid plan with storage enabled.'}</p>
                    </div>
                </div>
            )}
            <div className="flex items-center justify-between space-y-2 flex-wrap gap-2">
                <h2 className="text-3xl font-bold tracking-tight">Cloud Storage</h2>
                <div className="flex items-center space-x-2">
                    <Dialog>
                        <DialogTrigger asChild>
                            <Button size="sm" variant="outline" className="gap-2">
                                <PlusCircle className="h-4 w-4" /> Request or buy storage
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                            <DialogHeader>
                                <DialogTitle>Request or buy storage</DialogTitle>
                                <DialogDescription>
                                    Request extra storage (free, admin approval) or buy more with a one-time payment.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="space-y-6 pt-2">
                                <StorageRequestSection />
                                <BuyStorageSection />
                            </div>
                        </DialogContent>
                    </Dialog>
                    <Input
                        type="file"
                        className="hidden"
                        ref={fileInputRef}
                        onChange={handleFileChange}
                    />
                    <Button onClick={handleUploadClick} disabled={uploading}>
                        {uploading ? (
                            <span className="animate-spin mr-2">⏳</span>
                        ) : (
                            <Upload className="mr-2 h-4 w-4" />
                        )}
                        Upload File
                    </Button>
                </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 items-start">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Storage Usage</CardTitle>
                        <HardDrive className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">
                            {used.toFixed(2)} MB / {limit} MB
                        </div>
                        <Progress value={usagePercentage} className="mt-3 h-2" />
                        <p className="text-xs text-muted-foreground mt-2">
                            {usagePercentage.toFixed(1)}% of allocated storage used
                        </p>
                    </CardContent>
                </Card>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Files</CardTitle>
                    <CardDescription>
                        Manage files stored in your team's Google Cloud Storage bucket.
                    </CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                    {isLoading && !data ? (
                        <div className="py-8 px-6 text-center text-muted-foreground">Loading files...</div>
                    ) : !data?.files?.length ? (
                        <div className="flex flex-col items-center justify-center py-12 px-6 text-center text-muted-foreground border-2 border-dashed rounded-lg mx-6 mb-6">
                            <FileIcon className="h-12 w-12 mb-4 text-muted-foreground/50" />
                            <p>{error ? 'File list unavailable.' : 'No files uploaded yet.'}</p>
                            <p className="text-sm">{error ? 'You can still request or buy more storage using the button above.' : 'Click the upload button to add your first file.'}</p>
                        </div>
                    ) : (
                        <div className="border-t overflow-auto max-h-[420px] min-h-[120px]">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>File Name</TableHead>
                                        <TableHead>Size (MB)</TableHead>
                                        <TableHead>Uploaded By</TableHead>
                                        <TableHead>Date</TableHead>
                                        <TableHead className="text-right">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {data?.files.map((file) => (
                                        <TableRow key={file.id}>
                                            <TableCell className="font-medium truncate max-w-[200px]" title={file.fileName}>
                                                {file.fileName}
                                            </TableCell>
                                            <TableCell>{parseFloat(file.sizeMb).toFixed(2)} MB</TableCell>
                                            <TableCell>{file.user?.name || 'Unknown'}</TableCell>
                                            <TableCell>
                                                {new Date(file.createdAt).toLocaleDateString()}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <div className="flex justify-end gap-2">
                                                    {file.publicUrl && (
                                                        <Button variant="outline" size="icon" onClick={() => handleCopyUrl(file.publicUrl)} title="Copy Public Link">
                                                            <Copy className="h-4 w-4" />
                                                        </Button>
                                                    )}
                                                    <Button variant="outline" size="icon" onClick={() => handleViewFile(file)} title="View File">
                                                        <Eye className="h-4 w-4" />
                                                    </Button>
                                                    {file.downloadUrl && (
                                                        <Button variant="outline" size="icon" asChild title="Download">
                                                            <a href={file.downloadUrl} target="_blank" rel="noopener noreferrer">
                                                                <Download className="h-4 w-4" />
                                                            </a>
                                                        </Button>
                                                    )}
                                                    <Button
                                                        variant="destructive"
                                                        size="icon"
                                                        onClick={() => handleDelete(file.id)}
                                                        disabled={deletingId === file.id}
                                                        title="Delete"
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    )}
                </CardContent>
            </Card>

            <Dialog open={!!previewFile} onOpenChange={(open: boolean) => !open && setPreviewFile(null)}>
                <DialogContent className="sm:max-w-[800px] w-full max-h-[90vh] flex flex-col items-center">
                    <DialogHeader className="w-full text-left">
                        <DialogTitle className="truncate pr-8">{previewFile?.name}</DialogTitle>
                    </DialogHeader>
                    <div className="relative w-full overflow-y-auto flex items-center justify-center bg-black/5 rounded-md min-h-[300px]">
                        {previewFile?.type === 'image' && (
                            <img src={previewFile.url} alt={previewFile.name} className="max-w-full max-h-[70vh] object-contain" />
                        )}
                        {previewFile?.type === 'video' && (
                            <video src={previewFile.url} controls autoPlay className="max-w-full max-h-[70vh]" />
                        )}
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
