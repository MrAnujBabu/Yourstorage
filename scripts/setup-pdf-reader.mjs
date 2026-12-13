import { readFile, writeFile, copyFile } from 'node:fs/promises';
const dir = 'android/app/src/main/java/com/studywithanuj/app';
await copyFile('native/pdf-reader/StudyPdfReaderPlugin.java', `${dir}/StudyPdfReaderPlugin.java`);
const activity = `${dir}/MainActivity.java`;
let source = await readFile(activity, 'utf8');
if (!source.includes('registerPlugin(StudyPdfReaderPlugin.class)')) {
  source = source.replace('public class MainActivity extends BridgeActivity {}', `public class MainActivity extends BridgeActivity {
  @Override public void onCreate(android.os.Bundle savedInstanceState) {
    registerPlugin(StudyPdfReaderPlugin.class);
    super.onCreate(savedInstanceState);
  }
}`);
  if (!source.includes('registerPlugin(StudyPdfReaderPlugin.class)')) throw new Error('Unexpected MainActivity template');
  await writeFile(activity, source);
}
const manifest = 'android/app/src/main/AndroidManifest.xml';
let xml = await readFile(manifest, 'utf8');
if (!xml.includes('<!-- study-image-reader -->')) {
  let query = '<!-- study-image-reader --><intent><action android:name="android.intent.action.VIEW" /><data android:mimeType="image/*" android:scheme="content" /></intent>';
  if (!xml.includes('<!-- study-pdf-reader -->')) query += '<!-- study-pdf-reader --><intent><action android:name="android.intent.action.VIEW" /><data android:mimeType="application/pdf" android:scheme="content" /></intent>';
  xml = xml.includes('<queries>') ? xml.replace('<queries>', `<queries>${query}`) : xml.replace('<application', `<queries>${query}</queries>\n    <application`);
  await writeFile(manifest, xml);
}
