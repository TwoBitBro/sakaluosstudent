package app.vercel.sakaluosstudent;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.DocumentsContract;
import android.provider.OpenableColumns;
import android.util.Base64;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;
import java.util.regex.Pattern;

@CapacitorPlugin(name = "NativeBackup")
public class NativeBackupPlugin extends Plugin {
    private static final String PREFERENCES = "student_os_native_backup";
    private static final String FOLDER_URI = "backup_folder_uri";
    private static final String FOLDER_NAME = "backup_folder_name";
    private static final String LAST_BACKUP_AT = "last_backup_at";
    private static final String LAST_BACKUP_NAME = "last_backup_name";
    private static final int BUFFER_SIZE = 8192;
    private static final int MAX_BACKUP_BYTES = 100 * 1024 * 1024;
    private static final Pattern BACKUP_NAME =
        Pattern.compile("^student-os-backup-[A-Za-z0-9TZ-]+(?:-\\d+)?\\.zip$");

    @PluginMethod
    public void getStatus(PluginCall call) {
        try {
            call.resolve(buildStatus());
        } catch (RuntimeException error) {
            call.reject("Could not check the selected backup folder: " + error.getMessage(), error);
        }
    }

    @PluginMethod
    public void selectFolder(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        intent.addFlags(
            Intent.FLAG_GRANT_READ_URI_PERMISSION
                | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION
                | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION
        );
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            intent.putExtra(DocumentsContract.EXTRA_INITIAL_URI, getSavedTreeUri());
        }
        startActivityForResult(call, intent, "folderResultCallback");
    }

    @ActivityCallback
    public void folderResultCallback(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            JSObject response = new JSObject();
            response.put("cancelled", true);
            call.resolve(response);
            return;
        }
        Intent data = result.getData();
        Uri treeUri = data.getData();
        if (treeUri == null || !DocumentsContract.isTreeUri(treeUri)) {
            call.reject("Android did not return a valid folder.");
            return;
        }

        try {
            int permissions = data.getFlags()
                & (Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            if ((permissions & Intent.FLAG_GRANT_READ_URI_PERMISSION) == 0
                || (permissions & Intent.FLAG_GRANT_WRITE_URI_PERMISSION) == 0) {
                call.reject("Android did not grant both read and write access to this folder.");
                return;
            }
            getContext().getContentResolver().takePersistableUriPermission(treeUri, permissions);
            if (!hasPersistedFolderAccess(treeUri)) {
                call.reject("Android did not persist access to the selected folder. Choose another folder.");
                return;
            }
            String folderName = getDocumentName(treeUri, true);
            if (folderName == null || folderName.trim().isEmpty()) {
                call.reject("Android could not verify the selected folder.");
                return;
            }
            boolean folderSaved = preferences().edit()
                .putString(FOLDER_URI, treeUri.toString())
                .putString(FOLDER_NAME, folderName)
                .commit();
            if (!folderSaved) {
                call.reject("Android granted folder access but Student OS could not remember it.");
                return;
            }
            call.resolve(buildStatus());
        } catch (SecurityException | IllegalArgumentException error) {
            call.reject("Android could not keep access to that folder: " + error.getMessage(), error);
        }
    }

    @PluginMethod
    public void writeBackup(PluginCall call) {
        String filename = call.getString("filename");
        String encoded = call.getString("base64");
        if (filename == null || !BACKUP_NAME.matcher(filename).matches() || encoded == null) {
            call.reject("A valid Student OS backup file is required.");
            return;
        }
        if (encoded.length() > ((long) MAX_BACKUP_BYTES * 4 / 3) + 8) {
            call.reject("This backup is larger than Android can safely write.");
            return;
        }

        Uri treeUri = getSavedTreeUri();
        if (treeUri == null || !hasPersistedFolderAccess(treeUri)) {
            call.reject("The selected backup folder is unavailable. Re-select it and grant access.");
            return;
        }

        byte[] bytes;
        try {
            bytes = Base64.decode(encoded, Base64.DEFAULT);
        } catch (IllegalArgumentException error) {
            call.reject("The backup data could not be decoded.", error);
            return;
        }
        if (bytes.length == 0 || bytes.length > MAX_BACKUP_BYTES) {
            call.reject("The backup is empty or larger than the 100 MB limit.");
            return;
        }

        Uri createdUri = null;
        try {
            String uniqueName = uniqueBackupName(treeUri, filename);
            Uri parentUri = getTreeDocumentUri(treeUri);
            createdUri = DocumentsContract.createDocument(
                getContext().getContentResolver(),
                parentUri,
                "application/zip",
                uniqueName
            );
            if (createdUri == null) throw new IOException("The folder provider did not create a backup file.");

            try (OutputStream output = getContext().getContentResolver().openOutputStream(createdUri, "w")) {
                if (output == null) throw new IOException("The folder provider did not open the new backup file.");
                output.write(bytes);
                output.flush();
            }
            byte[] written = readUriBytes(createdUri);
            if (written.length != bytes.length || !MessageDigest.isEqual(sha256(bytes), sha256(written))) {
                throw new IOException("The backup file did not match the data written to it.");
            }

            String actualName = getDocumentName(createdUri, false);
            if (actualName == null || actualName.isEmpty()) actualName = uniqueName;
            SimpleDateFormat dateFormat = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
            dateFormat.setTimeZone(TimeZone.getTimeZone("UTC"));
            String backedUpAt = dateFormat.format(new Date());
            boolean statusSaved = preferences().edit()
                .putString(LAST_BACKUP_AT, backedUpAt)
                .putString(LAST_BACKUP_NAME, actualName)
                .commit();
            JSObject response = new JSObject();
            response.put("filename", actualName);
            response.put("size", written.length);
            response.put("lastModified", System.currentTimeMillis());
            response.put("statusSaved", statusSaved);
            call.resolve(response);
        } catch (IOException | SecurityException | IllegalArgumentException error) {
            if (createdUri != null) {
                try {
                    DocumentsContract.deleteDocument(getContext().getContentResolver(), createdUri);
                } catch (Exception cleanupError) {
                    call.reject(
                        "Backup writing failed and Android could not remove the incomplete file. Check the folder before retrying.",
                        error
                    );
                    return;
                }
            }
            call.reject("Could not write and verify the backup in the selected folder: " + error.getMessage(), error);
        }
    }

    @PluginMethod
    public void listBackups(PluginCall call) {
        Uri treeUri = getSavedTreeUri();
        if (treeUri == null || !hasPersistedFolderAccess(treeUri)) {
            call.reject("The selected backup folder is unavailable. Re-select it and grant access.");
            return;
        }
        try {
            JSArray backups = new JSArray();
            for (BackupFile backup : queryBackups(treeUri)) {
                JSObject item = new JSObject();
                item.put("documentId", backup.documentId);
                item.put("name", backup.name);
                item.put("size", backup.size);
                item.put("lastModified", backup.lastModified);
                item.put("legacy", backup.legacy);
                backups.put(item);
            }
            JSObject response = new JSObject();
            response.put("backups", backups);
            call.resolve(response);
        } catch (IOException | SecurityException | IllegalArgumentException error) {
            call.reject("Could not read backup history from the selected folder: " + error.getMessage(), error);
        }
    }

    @PluginMethod
    public void readBackupFromFolder(PluginCall call) {
        String documentId = call.getString("documentId");
        Uri treeUri = getSavedTreeUri();
        if (documentId == null || treeUri == null || !hasPersistedFolderAccess(treeUri)) {
            call.reject("The selected backup folder is unavailable. Re-select it and grant access.");
            return;
        }
        try {
            BackupFile selected = null;
            for (BackupFile backup : queryBackups(treeUri)) {
                if (documentId.equals(backup.documentId)) {
                    selected = backup;
                    break;
                }
            }
            if (selected == null) {
                call.reject("That backup is no longer available in the selected folder.");
                return;
            }
            Uri fileUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, selected.documentId);
            byte[] bytes = readUriBytes(fileUri);
            JSObject response = new JSObject();
            response.put("filename", selected.name);
            response.put("base64", Base64.encodeToString(bytes, Base64.NO_WRAP));
            call.resolve(response);
        } catch (IOException | SecurityException | IllegalArgumentException error) {
            call.reject("Could not read the selected backup: " + error.getMessage(), error);
        }
    }

    @PluginMethod
    public void selectBackupFile(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        intent.putExtra(
            Intent.EXTRA_MIME_TYPES,
            new String[] { "application/zip", "application/x-zip-compressed", "application/json" }
        );
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        startActivityForResult(call, intent, "backupFileResultCallback");
    }

    @ActivityCallback
    public void backupFileResultCallback(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            JSObject response = new JSObject();
            response.put("cancelled", true);
            call.resolve(response);
            return;
        }
        Uri fileUri = result.getData().getData();
        if (fileUri == null) {
            call.reject("Android did not return a backup file.");
            return;
        }
        try {
            String filename = getDocumentName(fileUri, false);
            if (filename == null || filename.isEmpty()) filename = "selected-backup.zip";
            if (filename.contains("/") || filename.contains("\\")) {
                call.reject("The selected file has an invalid filename.");
                return;
            }
            String selectedName = filename;
            getBridge().execute(() -> {
                try {
                    byte[] bytes = readUriBytes(fileUri);
                    JSObject response = new JSObject();
                    response.put("cancelled", false);
                    response.put("filename", selectedName);
                    response.put("base64", Base64.encodeToString(bytes, Base64.NO_WRAP));
                    call.resolve(response);
                } catch (IOException | SecurityException | IllegalArgumentException error) {
                    call.reject("Could not read the selected backup file: " + error.getMessage(), error);
                }
            });
        } catch (SecurityException | IllegalArgumentException error) {
            call.reject("Android could not grant access to the selected backup: " + error.getMessage(), error);
        }
    }

    private SharedPreferences preferences() {
        return getContext().getSharedPreferences(PREFERENCES, Activity.MODE_PRIVATE);
    }

    private Uri getSavedTreeUri() {
        String value = preferences().getString(FOLDER_URI, null);
        return value == null ? null : Uri.parse(value);
    }

    private boolean hasPersistedFolderAccess(Uri treeUri) {
        boolean hasRead = false;
        boolean hasWrite = false;
        for (android.content.UriPermission permission : getContext().getContentResolver().getPersistedUriPermissions()) {
            if (treeUri.equals(permission.getUri())) {
                hasRead = permission.isReadPermission();
                hasWrite = permission.isWritePermission();
                break;
            }
        }
        if (!hasRead || !hasWrite) return false;
        try {
            return getDocumentName(treeUri, true) != null;
        } catch (SecurityException | IllegalArgumentException error) {
            return false;
        }
    }

    private JSObject buildStatus() {
        Uri treeUri = getSavedTreeUri();
        boolean selected = treeUri != null;
        boolean accessible = selected && hasPersistedFolderAccess(treeUri);
        String folderName = preferences().getString(FOLDER_NAME, "");
        if (accessible) {
            String currentName = getDocumentName(treeUri, true);
            if (currentName != null) folderName = currentName;
        }
        JSObject status = new JSObject();
        status.put("selected", selected);
        status.put("accessible", accessible);
        status.put("folderName", folderName);
        status.put("lastBackupAt", preferences().getString(LAST_BACKUP_AT, null));
        status.put("lastBackupName", preferences().getString(LAST_BACKUP_NAME, null));
        return status;
    }

    private Uri getTreeDocumentUri(Uri treeUri) {
        String documentId = DocumentsContract.getTreeDocumentId(treeUri);
        return DocumentsContract.buildDocumentUriUsingTree(treeUri, documentId);
    }

    private String getDocumentName(Uri uri, boolean treeUri) {
        Uri documentUri = treeUri ? getTreeDocumentUri(uri) : uri;
        String displayColumn = treeUri
            ? DocumentsContract.Document.COLUMN_DISPLAY_NAME
            : OpenableColumns.DISPLAY_NAME;
        try (Cursor cursor = getContext().getContentResolver().query(
            documentUri, new String[] { displayColumn }, null, null, null
        )) {
            if (cursor == null || !cursor.moveToFirst()) return null;
            int index = cursor.getColumnIndex(displayColumn);
            return index < 0 ? null : cursor.getString(index);
        }
    }

    private List<BackupFile> queryBackups(Uri treeUri) throws IOException {
        Uri childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(
            treeUri,
            DocumentsContract.getTreeDocumentId(treeUri)
        );
        List<BackupFile> backups = new ArrayList<>();
        try (Cursor cursor = getContext().getContentResolver().query(
            childrenUri,
            new String[] {
                DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                DocumentsContract.Document.COLUMN_SIZE,
                DocumentsContract.Document.COLUMN_LAST_MODIFIED,
                DocumentsContract.Document.COLUMN_MIME_TYPE
            },
            null,
            null,
            null
        )) {
            if (cursor == null) throw new IOException("The folder provider did not return a file list.");
            int idIndex = cursor.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_DOCUMENT_ID);
            int nameIndex = cursor.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_DISPLAY_NAME);
            int sizeIndex = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_SIZE);
            int modifiedIndex = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_LAST_MODIFIED);
            while (cursor.moveToNext()) {
                String name = cursor.getString(nameIndex);
                if (name == null || !isBackupFileName(name)) continue;
                backups.add(new BackupFile(
                    cursor.getString(idIndex),
                    name,
                    sizeIndex < 0 || cursor.isNull(sizeIndex) ? 0 : cursor.getLong(sizeIndex),
                    modifiedIndex < 0 || cursor.isNull(modifiedIndex) ? 0 : cursor.getLong(modifiedIndex),
                    name.endsWith(".json")
                ));
            }
        }
        Collections.sort(backups, Comparator.comparingLong((BackupFile backup) -> backup.lastModified).reversed());
        return backups;
    }

    private boolean isBackupFileName(String name) {
        return name.equals("student-os-device-data.json")
            || (name.startsWith("student-os-backup-")
                && name.endsWith(".zip")
                && !name.contains("..")
                && !name.contains("/"));
    }

    private String uniqueBackupName(Uri treeUri, String requestedName) throws IOException {
        List<BackupFile> existing = queryBackups(treeUri);
        List<String> names = new ArrayList<>();
        for (BackupFile backup : existing) names.add(backup.name);
        if (!names.contains(requestedName)) return requestedName;
        String base = requestedName.substring(0, requestedName.length() - 4);
        for (int suffix = 1; suffix <= 99; suffix++) {
            String candidate = base + "-" + suffix + ".zip";
            if (!names.contains(candidate)) return candidate;
        }
        throw new IOException("Could not create a unique backup filename.");
    }

    private byte[] readUriBytes(Uri uri) throws IOException {
        ContentResolver resolver = getContext().getContentResolver();
        try (InputStream input = resolver.openInputStream(uri);
            ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            if (input == null) throw new IOException("The folder provider did not open the file.");
            byte[] buffer = new byte[BUFFER_SIZE];
            int count;
            int total = 0;
            while ((count = input.read(buffer)) != -1) {
                total += count;
                if (total > MAX_BACKUP_BYTES) {
                    throw new IOException("The selected backup exceeds the 100 MB limit.");
                }
                output.write(buffer, 0, count);
            }
            return output.toByteArray();
        }
    }

    private byte[] sha256(byte[] input) throws IOException {
        try {
            return MessageDigest.getInstance("SHA-256").digest(input);
        } catch (NoSuchAlgorithmException error) {
            throw new IOException("SHA-256 verification is unavailable.", error);
        }
    }

    private static final class BackupFile {
        final String documentId;
        final String name;
        final long size;
        final long lastModified;
        final boolean legacy;

        BackupFile(String documentId, String name, long size, long lastModified, boolean legacy) {
            this.documentId = documentId;
            this.name = name;
            this.size = size;
            this.lastModified = lastModified;
            this.legacy = legacy;
        }
    }
}
