export const downloadFromSharePoint = async (filePath: string, triggerDownload = true, zone: 'z1' | 'z2' | 'z3' = 'z1'): Promise<ArrayBuffer | null> => {
    const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}/download-from-${zone}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ server_relative_url: filePath }),
    });

    if (!response.ok) {
        const error = await response.json();
        console.error('Download failed:', error);
        // Throw an error with the message from the server
        throw new Error(error.error || 'An unknown download error occurred.');
    }

    if (triggerDownload) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filePath.split('/').pop() || 'downloaded-file';
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        a.remove();
        return null; // No content to return when downloading
    } else {
        return await response.arrayBuffer(); // Return content for processing
    }
}