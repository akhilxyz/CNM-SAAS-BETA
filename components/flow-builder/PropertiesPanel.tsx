import React, { useMemo } from 'react';
import useSWR from 'swr';
import { Card, CardTitle, CardHeader, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { X, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

const fetcher = (url: string) => fetch(url).then((r) => r.json());

// Extract {{variable}} placeholders from template body text
function extractVariables(components: any[]): string[] {
    if (!Array.isArray(components)) return [];
    const vars: string[] = [];
    for (const comp of components) {
        const text = comp?.text || '';
        const matches = text.match(/\{\{(\d+)\}\}/g) || [];
        for (const m of matches) {
            if (!vars.includes(m)) vars.push(m);
        }
        // Also check button sub-components
        if (Array.isArray(comp.buttons)) {
            for (const btn of comp.buttons) {
                const btnMatches = (btn?.url || '').match(/\{\{(\d+)\}\}/g) || [];
                for (const m of btnMatches) {
                    if (!vars.includes(m)) vars.push(m);
                }
            }
        }
    }
    return vars.sort((a, b) => {
        const na = parseInt(a.replace(/\D/g, ''));
        const nb = parseInt(b.replace(/\D/g, ''));
        return na - nb;
    });
}

export function PropertiesPanel({ selectedNode, updateNodeData, closePanel }: any) {
    // NOTE: All hooks must be called unconditionally (Rules of Hooks)
    // The null guard is placed AFTER all hooks.
    const data = selectedNode?.data ?? {};

    const handleChange = (key: string, value: any) => {
        if (!selectedNode) return;
        updateNodeData(selectedNode.id, { [key]: value });
    };

    // Fetch templates when a message node is selected
    const { data: templates, isLoading: templatesLoading } = useSWR(
        selectedNode?.type === 'message' ? '/api/templates/list' : null,
        fetcher
    );

    // Fetch tags when a trigger node with tag_added is selected
    const { data: tagsData, isLoading: tagsLoading } = useSWR(
        (selectedNode?.type === 'trigger' && data.triggerType === 'tag_added') ||
            (selectedNode?.type === 'condition' && data.conditionType === 'has_tag')
            ? '/api/tags'
            : null,
        fetcher
    );

    // Find the selected template object and extract its variables
    const selectedTemplate = useMemo(() => {
        if (!templates || !data.templateId) return null;
        return templates.find((t: any) => t.id === parseInt(data.templateId));
    }, [templates, data.templateId]);

    const templateVariables = useMemo(() => {
        if (!selectedTemplate?.components) return [];
        return extractVariables(selectedTemplate.components);
    }, [selectedTemplate]);

    // Guard placed after all hooks — React requires consistent hook call order
    if (!selectedNode) return null;

    return (
        <Card className="absolute top-4 right-4 w-80 shadow-2xl border-2 z-50 bg-background/95 backdrop-blur-md flex flex-col"
            style={{ maxHeight: 'calc(100vh - 100px)' }}>
            <CardHeader className="flex flex-row items-center justify-between py-3 px-4 border-b shrink-0">
                <CardTitle className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Properties</CardTitle>
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={closePanel}>
                    <X className="h-4 w-4" />
                </Button>
            </CardHeader>
            <CardContent className="p-4 flex-1 overflow-y-auto space-y-4">

                {/* Node Label */}
                <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-muted-foreground">Node Label</Label>
                    <Input
                        value={data.label || ''}
                        onChange={(e) => handleChange('label', e.target.value)}
                        className="h-8 text-sm"
                    />
                </div>

                <div className="border-t" />

                {/* TRIGGER NODE */}
                {selectedNode.type === 'trigger' && (
                    <div className="space-y-4">
                        <div className="space-y-1.5">
                            <Label className="text-xs font-semibold">Trigger Event</Label>
                            <Select value={data.triggerType || ''} onValueChange={(v) => handleChange('triggerType', v)}>
                                <SelectTrigger className="h-8 text-sm">
                                    <SelectValue placeholder="Select Trigger" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="tag_added">Contact Tag Added</SelectItem>
                                    <SelectItem value="contact_created">New Contact Created</SelectItem>
                                    <SelectItem value="specific_date">Specific Date / Time</SelectItem>
                                    <SelectItem value="manual">Manual Enrollment</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Tag Picker for tag_added */}
                        {data.triggerType === 'tag_added' && (
                            <div className="space-y-1.5">
                                <Label className="text-xs font-semibold">Tag to Watch</Label>
                                {tagsLoading ? (
                                    <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
                                        <Loader2 className="w-3 h-3 animate-spin" /> Loading tags…
                                    </div>
                                ) : (
                                    <Select value={data.triggerTagId?.toString() || ''} onValueChange={(v) => handleChange('triggerTagId', v)}>
                                        <SelectTrigger className="h-8 text-sm">
                                            <SelectValue placeholder="Select a tag" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {(tagsData || []).map((tag: any) => (
                                                <SelectItem key={tag.id} value={tag.id.toString()}>
                                                    <div className="flex items-center gap-2">
                                                        <span
                                                            className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
                                                            style={{ backgroundColor: tag.color || '#888' }}
                                                        />
                                                        {tag.name}
                                                    </div>
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                )}
                                {!tagsLoading && (tagsData || []).length === 0 && (
                                    <p className="text-[11px] text-muted-foreground">No tags found. Create tags first in Contacts.</p>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {/* MESSAGE NODE */}
                {selectedNode.type === 'message' && (
                    <div className="space-y-4">
                        <div className="space-y-1.5">
                            <Label className="text-xs font-semibold">Message Type</Label>
                            <Select value={data.messageType || ''} onValueChange={(v) => {
                                handleChange('messageType', v);
                                handleChange('templateId', '');
                                handleChange('templateVariableValues', {});
                            }}>
                                <SelectTrigger className="h-8 text-sm">
                                    <SelectValue placeholder="Select Type" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="template">WhatsApp Template</SelectItem>
                                    <SelectItem value="custom">Custom Text</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Template Picker */}
                        {data.messageType === 'template' && (
                            <>
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-semibold">Template</Label>
                                    {templatesLoading ? (
                                        <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
                                            <Loader2 className="w-3 h-3 animate-spin" /> Loading templates…
                                        </div>
                                    ) : (
                                        <Select
                                            value={data.templateId?.toString() || ''}
                                            onValueChange={(v) => {
                                                handleChange('templateId', v);
                                                handleChange('templateVariableValues', {});
                                            }}>
                                            <SelectTrigger className="h-8 text-sm">
                                                <SelectValue placeholder="Select template" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {(templates || []).map((t: any) => (
                                                    <SelectItem key={t.id} value={t.id.toString()}>
                                                        <div className="flex items-center gap-2">
                                                            <span className="truncate">{t.name}</span>
                                                            <Badge variant="outline" className="text-[10px] px-1 py-0 font-normal shrink-0">
                                                                {t.language}
                                                            </Badge>
                                                        </div>
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    )}
                                    {!templatesLoading && (templates || []).length === 0 && (
                                        <p className="text-[11px] text-muted-foreground">No approved templates found.</p>
                                    )}
                                </div>

                                {/* Dynamic Variable Fields */}
                                {templateVariables.length > 0 && (
                                    <div className="space-y-2">
                                        <Label className="text-xs font-semibold">Template Variables</Label>
                                        <p className="text-[10px] text-muted-foreground">Map each variable to a contact field or enter a static value.</p>
                                        <div className="space-y-2">
                                            {templateVariables.map((varPlaceholder) => {
                                                const varKey = varPlaceholder.replace(/\{\{|\}\}/g, '');
                                                return (
                                                    <div key={varKey} className="flex items-center gap-2">
                                                        <span className="text-xs font-mono bg-muted px-1.5 py-0.5 rounded shrink-0 text-muted-foreground">
                                                            {varPlaceholder}
                                                        </span>
                                                        <Input
                                                            className="h-7 text-xs flex-1"
                                                            placeholder="e.g. {{contact.name}}"
                                                            value={data.templateVariableValues?.[varKey] || ''}
                                                            onChange={(e) => handleChange('templateVariableValues', {
                                                                ...(data.templateVariableValues || {}),
                                                                [varKey]: e.target.value
                                                            })}
                                                        />
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                            </>
                        )}

                        {/* Custom Text */}
                        {data.messageType === 'custom' && (
                            <div className="space-y-1.5">
                                <Label className="text-xs font-semibold">Message Body</Label>
                                <textarea
                                    className="flex min-h-[80px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                    placeholder="Type custom message..."
                                    value={data.customText || ''}
                                    onChange={(e) => handleChange('customText', e.target.value)}
                                />
                            </div>
                        )}
                    </div>
                )}

                {/* DELAY NODE */}
                {selectedNode.type === 'delay' && (
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-1.5">
                                <Label className="text-xs font-semibold">Wait for</Label>
                                <Input
                                    type="number"
                                    value={data.delayValue || ''}
                                    onChange={(e) => handleChange('delayValue', e.target.value)}
                                    className="h-8 text-sm"
                                    min="1"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs font-semibold">Unit</Label>
                                <Select value={data.delayUnit || ''} onValueChange={(v) => handleChange('delayUnit', v)}>
                                    <SelectTrigger className="h-8 text-sm">
                                        <SelectValue placeholder="Unit" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="minutes">Minutes</SelectItem>
                                        <SelectItem value="hours">Hours</SelectItem>
                                        <SelectItem value="days">Days</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                    </div>
                )}

                {/* CONDITION NODE */}
                {selectedNode.type === 'condition' && (
                    <div className="space-y-4">
                        <div className="space-y-1.5">
                            <Label className="text-xs font-semibold">Condition Type</Label>
                            <Select value={data.conditionType || ''} onValueChange={(v) => handleChange('conditionType', v)}>
                                <SelectTrigger className="h-8 text-sm">
                                    <SelectValue placeholder="Select Condition" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="has_replied">Contact has replied</SelectItem>
                                    <SelectItem value="has_tag">Contact has a Tag</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {data.conditionType === 'has_tag' && (
                            <div className="space-y-1.5">
                                <Label className="text-xs font-semibold">Tag to Check</Label>
                                {tagsLoading ? (
                                    <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
                                        <Loader2 className="w-3 h-3 animate-spin" /> Loading tags…
                                    </div>
                                ) : (
                                    <Select value={data.conditionTagId?.toString() || ''} onValueChange={(v) => handleChange('conditionTagId', v)}>
                                        <SelectTrigger className="h-8 text-sm">
                                            <SelectValue placeholder="Select tag" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {(tagsData || []).map((tag: any) => (
                                                <SelectItem key={tag.id} value={tag.id.toString()}>
                                                    <div className="flex items-center gap-2">
                                                        <span
                                                            className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
                                                            style={{ backgroundColor: tag.color || '#888' }}
                                                        />
                                                        {tag.name}
                                                    </div>
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {/* ACTION NODE */}
                {selectedNode.type === 'action' && (
                    <div className="space-y-4">
                        <div className="space-y-1.5">
                            <Label className="text-xs font-semibold">CRM Action</Label>
                            <Select value={data.actionType || ''} onValueChange={(v) => handleChange('actionType', v)}>
                                <SelectTrigger className="h-8 text-sm">
                                    <SelectValue placeholder="Select Action" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="add_tag">Add Tag to Contact</SelectItem>
                                    <SelectItem value="remove_tag">Remove Tag from Contact</SelectItem>
                                    <SelectItem value="stop_campaign">Stop Campaign for Contact</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {(data.actionType === 'add_tag' || data.actionType === 'remove_tag') && (
                            <div className="space-y-1.5">
                                <Label className="text-xs font-semibold">Tag</Label>
                                <Input
                                    placeholder="Tag Name or ID"
                                    value={data.tagId || ''}
                                    onChange={(e) => handleChange('tagId', e.target.value)}
                                    className="h-8 text-sm"
                                />
                            </div>
                        )}
                    </div>
                )}

            </CardContent>
        </Card>
    );
}
