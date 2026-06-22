// FileUpload — drag-and-drop file upload with progress and validation
// Uses Mantine Dropzone for the UI, ofetch for the upload
import { useState, useCallback } from 'react';
import {
  Group,
  Text,
  Stack,
  Progress,
  Paper,
  ActionIcon,
  List,
} from '@mantine/core';
import { Dropzone, IMAGE_MIME_TYPE, PDF_MIME_TYPE } from '@mantine/dropzone';
import { useTranslation } from 'react-i18next';
import { filesApi } from '@/api/files';
import {
  UploadIcon,
  DocumentUploadIcon,
  CancelIcon,
  DeleteIcon,
  SuccessIcon,
  AlertIcon,
} from '@qms/icons';

interface FileUploadProps {
  documentId?: string;
  maxFileSizeMB?: number;
  onUploadComplete?: (file: any) => void;
  onUploadError?: (error: unknown) => void;
}

const ALL_ACCEPTED_TYPES = [...IMAGE_MIME_TYPE, ...PDF_MIME_TYPE,
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/csv',
  'text/plain',
  'application/zip',
];

interface UploadingFile {
  id: string;
  file: File;
  progress: number;
  status: 'uploading' | 'success' | 'error';
  error?: string;
}

export function FileUpload({
  documentId,
  maxFileSizeMB = 50,
  onUploadComplete,
  onUploadError,
}: FileUploadProps) {
  const { t } = useTranslation('common');
  const [uploadingFiles, setUploadingFiles] = useState<UploadingFile[]>([]);

  const handleDrop = useCallback(async (files: File[]) => {
    const newFiles: UploadingFile[] = files.map((file) => ({
      id: `${file.name}-${Date.now()}`,
      file,
      progress: 0,
      status: 'uploading' as const,
    }));

    setUploadingFiles((prev) => [...prev, ...newFiles]);

    for (const newFile of newFiles) {
      try {
        const result = await filesApi.upload(newFile.file, documentId);
        setUploadingFiles((prev) =>
          prev.map((f) =>
            f.id === newFile.id ? { ...f, progress: 100, status: 'success' } : f
          )
        );
        onUploadComplete?.(result);
      } catch (err) {
        setUploadingFiles((prev) =>
          prev.map((f) =>
            f.id === newFile.id ? { ...f, status: 'error', error: String(err) } : f
          )
        );
        onUploadError?.(err);
      }
    }
  }, [documentId, onUploadComplete, onUploadError]);

  const removeFile = (id: string) => {
    setUploadingFiles((prev) => prev.filter((f) => f.id !== id));
  };

  return (
    <Stack gap="sm">
      <Dropzone
        onDrop={handleDrop}
        onReject={(files) => console.warn('Rejected files:', files)}
        maxSize={maxFileSizeMB * 1024 * 1024}
        accept={ALL_ACCEPTED_TYPES}
      >
        <Group justify="center" gap="xl" mih={100} style={{ pointerEvents: 'none' }}>
          <Dropzone.Accept>
            <UploadIcon size={40} color="var(--mantine-color-blue-6)" />
          </Dropzone.Accept>
          <Dropzone.Reject>
            <AlertIcon size={40} color="var(--mantine-color-red-6)" />
          </Dropzone.Reject>
          <Dropzone.Idle>
            <DocumentUploadIcon size={40} color="var(--mantine-color-gray-5)" />
          </Dropzone.Idle>
          <Stack gap={0}>
            <Text size="sm" fw={500}>
              Drag files here or click to browse
            </Text>
            <Text size="xs" c="dimmed">
              Max {maxFileSizeMB}MB — PDF, Word, Excel, images, CSV, ZIP
            </Text>
          </Stack>
        </Group>
      </Dropzone>

      {uploadingFiles.length > 0 && (
        <Stack gap="xs">
          {uploadingFiles.map((uf) => (
            <Paper key={uf.id} p="xs" withBorder>
              <Group justify="space-between">
                <Group gap="xs">
                  {uf.status === 'success' && <SuccessIcon size={16} color="green" />}
                  {uf.status === 'error' && <AlertIcon size={16} color="red" />}
                  {uf.status === 'uploading' && <UploadIcon size={16} />}
                  <Text size="sm" lineClamp={1} maw={200}>
                    {uf.file.name}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {(uf.file.size / 1024).toFixed(0)} KB
                  </Text>
                </Group>
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  size="sm"
                  onClick={() => removeFile(uf.id)}
                >
                  <CancelIcon size={14} />
                </ActionIcon>
              </Group>
              {uf.status === 'uploading' && (
                <Progress value={uf.progress} size="xs" mt={4} />
              )}
              {uf.status === 'error' && (
                <Text size="xs" c="red" mt={4}>Upload failed</Text>
              )}
            </Paper>
          ))}
        </Stack>
      )}
    </Stack>
  );
}
