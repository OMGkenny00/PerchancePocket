package com.kenny.sparkdeck;

import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.provider.DocumentsContract.Document;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Reads and writes one page's files in the folder you picked. assets/agent-ui.js decides what goes
 * where. Everything here runs away from the main thread, one call at a time.
 * Each page has its own folder inside the one you picked, so several pages can share it.
 */
final class FolderSync {
    private final ContentResolver cr;
    private final SharedPreferences saved;
    private Uri tree;
    /** Document ids of this page's folders, by path. "" is the page's own folder. */
    private final HashMap<String, String> dirs = new HashMap<String, String>();
    private final HashMap<String, String> files = new HashMap<String, String>();

    FolderSync(Context c) {
        cr = c.getContentResolver();
        saved = c.getSharedPreferences("folder", Context.MODE_PRIVATE);
    }

    void picked(Uri t) {
        try { // so it still works after the app restarts
            cr.takePersistableUriPermission(t, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        } catch (SecurityException ignored) { }
        saved.edit().putString("tree", t.toString()).apply();
    }

    /** The name of the folder used last, or nothing. */
    String last() {
        String t = saved.getString("tree", "");
        return t.isEmpty() ? "" : label(Uri.parse(t));
    }

    private static String label(Uri t) {
        String id = DocumentsContract.getTreeDocumentId(t);
        id = id.substring(id.indexOf(':') + 1);
        return id.isEmpty() ? "the chosen folder" : id;
    }

    /** Opens this page's folder, and makes it if it isn't there. */
    JSONObject open(String page) throws IOException, JSONException {
        String t = saved.getString("tree", "");
        if (t.isEmpty()) throw new IOException("Choose a folder first");
        tree = Uri.parse(t);
        dirs.clear();
        files.clear();
        try {
            String top = DocumentsContract.getTreeDocumentId(tree);
            dirs.put("", child(top, page, true));
        } catch (SecurityException | IllegalArgumentException | IOException e) {
            saved.edit().remove("tree").apply();
            throw new IOException("That folder can't be used any more. Choose it again.");
        }
        return new JSONObject().put("name", label(tree)).put("label", label(tree) + "/" + page);
    }

    JSONArray list() throws IOException, JSONException {
        JSONArray out = new JSONArray();
        files.clear();
        String home = dirs.get("");
        if (home == null) throw new IOException("No folder is open");
        dirs.clear();
        dirs.put("", home);
        walk("", home, out, 0);
        return out;
    }

    private void walk(String at, String id, JSONArray out, int deep) throws IOException, JSONException {
        Cursor c = children(id);
        java.util.ArrayList<String[]> inside = new java.util.ArrayList<String[]>();
        try {
            while (c.moveToNext() && out.length() < 2000) {
                String name = c.getString(1), path = at.isEmpty() ? name : at + "/" + name;
                if (Document.MIME_TYPE_DIR.equals(c.getString(2))) {
                    if (at.isEmpty() && name.equals("conflicts")) dirs.put(path, c.getString(0));
                    else if (path.equals("src") || path.startsWith("src/")) inside.add(new String[] {path, c.getString(0)});
                } else if (!at.isEmpty() || name.equals("main.pjs") || name.equals("index.html")) {
                    files.put(path, c.getString(0));
                    out.put(new JSONObject().put("path", path).put("at", c.getLong(3)).put("size", c.getLong(4)));
                } else {
                    files.put(path, c.getString(0));
                }
            }
        } finally {
            c.close();
        }
        for (String[] d : inside) {
            dirs.put(d[0], d[1]);
            if (deep < 8) walk(d[0], d[1], out, deep + 1);
        }
    }

    String read(String path) throws IOException {
        String id = files.get(path);
        if (id == null) throw new IOException(path + " isn't in the folder");
        InputStream in = cr.openInputStream(DocumentsContract.buildDocumentUriUsingTree(tree, id));
        if (in == null) throw new IOException("Couldn't read " + path);
        try {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] part = new byte[16384];
            for (int n = in.read(part); n >= 0; n = in.read(part)) {
                b.write(part, 0, n);
                if (b.size() > 8000000) throw new IOException(path + " is too big");
            }
            String s = b.toString("UTF-8");
            return s.startsWith("\uFEFF") ? s.substring(1) : s;
        } finally {
            in.close();
        }
    }

    void write(String path, String text) throws IOException {
        for (String part : path.split("/", -1)) {
            if (!part.matches("[A-Za-z0-9][A-Za-z0-9._-]*")) throw new IOException("Not a name the app can use: " + path);
        }
        if (!path.matches("(main\\.pjs|index\\.html|AGENTS\\.md|page-errors\\.txt|(src|conflicts)/.+)")) throw new IOException("Not one of the page's files: " + path);
        String id = files.get(path);
        if (id == null) {
            int cut = path.lastIndexOf('/');
            id = child(dir(cut < 0 ? "" : path.substring(0, cut)), path.substring(cut + 1), false);
            files.put(path, id);
        }
        OutputStream out = cr.openOutputStream(DocumentsContract.buildDocumentUriUsingTree(tree, id), "wt");
        if (out == null) throw new IOException("Couldn't write " + path);
        try { out.write(text.getBytes("UTF-8")); } finally { out.close(); }
    }

    private String dir(String path) throws IOException {
        String id = dirs.get(path);
        if (id != null) return id;
        int cut = path.lastIndexOf('/');
        if (path.isEmpty()) throw new IOException("No folder is open");
        id = child(dir(cut < 0 ? "" : path.substring(0, cut)), path.substring(cut + 1), true);
        dirs.put(path, id);
        return id;
    }

    /** Finds something by name, or makes it. */
    private String child(String parent, String name, boolean folder) throws IOException {
        Cursor c = children(parent);
        try {
            while (c.moveToNext()) {
                if (name.equals(c.getString(1)) && Document.MIME_TYPE_DIR.equals(c.getString(2)) == folder) return c.getString(0);
            }
        } finally {
            c.close();
        }
        // A plain type, so Android doesn't add an ending of its own to the name.
        Uri made = DocumentsContract.createDocument(cr, DocumentsContract.buildDocumentUriUsingTree(tree, parent),
                folder ? Document.MIME_TYPE_DIR : "application/octet-stream", name);
        if (made == null) throw new IOException("Couldn't make " + name + " in the folder");
        return DocumentsContract.getDocumentId(made);
    }

    private Cursor children(String id) throws IOException {
        Cursor c = cr.query(DocumentsContract.buildChildDocumentsUriUsingTree(tree, id), new String[] {Document.COLUMN_DOCUMENT_ID,
                Document.COLUMN_DISPLAY_NAME, Document.COLUMN_MIME_TYPE, Document.COLUMN_LAST_MODIFIED, Document.COLUMN_SIZE}, null, null, null);
        if (c == null) throw new IOException("Couldn't open the folder");
        return c;
    }
}
