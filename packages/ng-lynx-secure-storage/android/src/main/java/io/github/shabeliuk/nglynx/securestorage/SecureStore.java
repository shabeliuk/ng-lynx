// Copyright 2026 The ng-lynx Authors. Licensed under the Apache License 2.0.

package io.github.shabeliuk.nglynx.securestorage;

import android.content.Context;
import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyPermanentlyInvalidatedException;
import android.security.keystore.KeyProperties;
import android.util.AtomicFile;
import androidx.annotation.Nullable;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.KeyPairGenerator;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.SecureRandom;
import java.security.UnrecoverableKeyException;
import java.security.spec.MGF1ParameterSpec;
import java.security.spec.X509EncodedKeySpec;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.OAEPParameterSpec;
import javax.crypto.spec.PSource;
import javax.crypto.spec.SecretKeySpec;

/**
 * One file for each value, sealed with AES-GCM. The files are left out of backups: the keys never
 * leave the phone, so another one couldn't read them.
 *
 * <p>A plain value's AES key is in the Android Keystore. A value behind biometrics has an AES key of
 * its own, wrapped by a Keystore RSA key whose private half needs a fingerprint or face for each
 * use. Two halves, because storing a value asks nothing: with one AES key, sealing would prompt too.
 *
 * <p>Not thread-safe: the module calls it from one thread.
 */
final class SecureStore {
  private static final String KEYSTORE = "AndroidKeyStore";
  private static final String PLAIN_KEY = "ng-lynx-secure-storage";
  private static final String BIOMETRIC_KEY = "ng-lynx-secure-storage.biometrics";
  private static final byte PLAIN = 1;
  private static final byte PROTECTED = 2;
  private static final int IV_BYTES = 12;
  private static final int TAG_BITS = 128;

  private final File folder;

  SecureStore(Context context) {
    folder = new File(context.getNoBackupFilesDir(), "ng-lynx-secure-storage");
  }

  /** A value behind biometrics, and the cipher the person has to unlock. */
  static final class Locked {
    final Cipher cipher;
    private final byte[] wrappedKey;
    private final byte[] sealed;
    private final byte[] name;

    Locked(Cipher cipher, byte[] wrappedKey, byte[] sealed, byte[] name) {
      this.cipher = cipher;
      this.wrappedKey = wrappedKey;
      this.sealed = sealed;
      this.name = name;
    }

    String open() throws GeneralSecurityException {
      return unseal(new SecretKeySpec(cipher.doFinal(wrappedKey), "AES"), sealed, name);
    }
  }

  /** What {@link #get} found: a value, one that is locked, or neither. */
  static final class Found {
    @Nullable final String value;
    @Nullable final Locked locked;

    Found(@Nullable String value, @Nullable Locked locked) {
      this.value = value;
      this.locked = locked;
    }
  }

  boolean has(String key) throws GeneralSecurityException, IOException {
    byte[] content = read(key);
    if (content == null) return false;
    if (content[0] != PROTECTED || unwrapping() != null) return true;
    dropProtected();
    return false;
  }

  Found get(String key) throws GeneralSecurityException, IOException {
    byte[] content = read(key);
    if (content == null) return new Found(null, null);
    ByteBuffer in = ByteBuffer.wrap(content);
    if (in.get() == PLAIN) {
      SecretKey secret = (SecretKey) keystore().getKey(PLAIN_KEY, null);
      if (secret == null) {
        // Without its key the value is lost.
        remove(key);
        return new Found(null, null);
      }
      return new Found(unseal(secret, rest(in), name(key)), null);
    }
    Cipher cipher = unwrapping();
    if (cipher == null) {
      dropProtected();
      return new Found(null, null);
    }
    byte[] wrappedKey = new byte[in.getShort()];
    in.get(wrappedKey);
    return new Found(null, new Locked(cipher, wrappedKey, rest(in), name(key)));
  }

  void setPlain(String key, String value) throws GeneralSecurityException, IOException {
    SecretKey secret = (SecretKey) keystore().getKey(PLAIN_KEY, null);
    if (secret == null) {
      KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE);
      generator.init(
          new KeyGenParameterSpec.Builder(
                  PLAIN_KEY, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
              .setKeySize(256)
              .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
              .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
              .build());
      secret = generator.generateKey();
    }
    byte[] sealed = seal(secret, value, name(key));
    write(key, ByteBuffer.allocate(1 + sealed.length).put(PLAIN).put(sealed).array());
  }

  /** The caller has checked that a fingerprint or face is set up: the Keystore refuses otherwise. */
  void setProtected(String key, String value) throws GeneralSecurityException, IOException {
    // The public half still works once a new finger has ended the private one.
    if (unwrapping() == null) {
      dropProtected();
      createBiometricKey();
    }
    PublicKey keystoreKey = keystore().getCertificate(BIOMETRIC_KEY).getPublicKey();
    // As a key of its own: Android 6 asks for the person even for the Keystore's public half.
    PublicKey publicKey =
        KeyFactory.getInstance(keystoreKey.getAlgorithm())
            .generatePublic(new X509EncodedKeySpec(keystoreKey.getEncoded()));

    byte[] secret = new byte[32];
    new SecureRandom().nextBytes(secret);
    Cipher wrapping = rsa();
    wrapping.init(Cipher.ENCRYPT_MODE, publicKey, oaep());
    byte[] wrappedKey = wrapping.doFinal(secret);
    byte[] sealed = seal(new SecretKeySpec(secret, "AES"), value, name(key));
    write(
        key,
        ByteBuffer.allocate(1 + 2 + wrappedKey.length + sealed.length)
            .put(PROTECTED)
            .putShort((short) wrappedKey.length)
            .put(wrappedKey)
            .put(sealed)
            .array());
  }

  void remove(String key) throws GeneralSecurityException {
    new AtomicFile(file(key)).delete();
  }

  void clear() throws GeneralSecurityException, IOException {
    for (File file : files()) new AtomicFile(file).delete();
    KeyStore keystore = keystore();
    keystore.deleteEntry(PLAIN_KEY);
    keystore.deleteEntry(BIOMETRIC_KEY);
  }

  /** The cipher that opens protected values once the person confirms, or null if its key has ended. */
  @Nullable
  private static Cipher unwrapping() throws GeneralSecurityException, IOException {
    try {
      PrivateKey key = (PrivateKey) keystore().getKey(BIOMETRIC_KEY, null);
      if (key == null) return null;
      Cipher cipher = rsa();
      cipher.init(Cipher.DECRYPT_MODE, key, oaep());
      return cipher;
    } catch (KeyPermanentlyInvalidatedException | UnrecoverableKeyException e) {
      // A finger or face was added, or the screen lock was turned off.
      return null;
    }
  }

  private static void createBiometricKey() throws GeneralSecurityException {
    KeyGenParameterSpec.Builder spec =
        new KeyGenParameterSpec.Builder(BIOMETRIC_KEY, KeyProperties.PURPOSE_DECRYPT)
            .setKeySize(2048)
            .setDigests(KeyProperties.DIGEST_SHA256, KeyProperties.DIGEST_SHA1)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_RSA_OAEP)
            .setUserAuthenticationRequired(true);
    // Both say: for each use, and by biometrics only.
    if (Build.VERSION.SDK_INT >= 30) {
      spec.setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG);
    } else {
      spec.setUserAuthenticationValidityDurationSeconds(-1);
    }
    if (Build.VERSION.SDK_INT >= 24) spec.setInvalidatedByBiometricEnrollment(true);
    KeyPairGenerator generator =
        KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_RSA, KEYSTORE);
    generator.initialize(spec.build());
    generator.generateKeyPair();
  }

  /** Every protected value shares the key that has ended, so none can be read again. */
  private void dropProtected() throws GeneralSecurityException, IOException {
    for (File file : files()) {
      AtomicFile entry = new AtomicFile(file);
      if (entry.readFully()[0] == PROTECTED) entry.delete();
    }
    keystore().deleteEntry(BIOMETRIC_KEY);
  }

  private static Cipher rsa() throws GeneralSecurityException {
    return Cipher.getInstance("RSA/ECB/OAEPWithSHA-256AndMGF1Padding");
  }

  /** The Keystore does MGF1 with SHA-1 only, whatever the name above suggests. */
  private static OAEPParameterSpec oaep() {
    return new OAEPParameterSpec(
        "SHA-256", "MGF1", MGF1ParameterSpec.SHA1, PSource.PSpecified.DEFAULT);
  }

  private static byte[] seal(SecretKey secret, String value, byte[] name)
      throws GeneralSecurityException {
    Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
    cipher.init(Cipher.ENCRYPT_MODE, secret);
    // Bound to its name, so a file moved to another name doesn't open.
    cipher.updateAAD(name);
    byte[] iv = cipher.getIV();
    byte[] text = cipher.doFinal(value.getBytes(StandardCharsets.UTF_8));
    return ByteBuffer.allocate(iv.length + text.length).put(iv).put(text).array();
  }

  private static String unseal(SecretKey secret, byte[] sealed, byte[] name)
      throws GeneralSecurityException {
    Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
    cipher.init(Cipher.DECRYPT_MODE, secret, new GCMParameterSpec(TAG_BITS, sealed, 0, IV_BYTES));
    cipher.updateAAD(name);
    return new String(
        cipher.doFinal(sealed, IV_BYTES, sealed.length - IV_BYTES), StandardCharsets.UTF_8);
  }

  private static KeyStore keystore() throws GeneralSecurityException, IOException {
    KeyStore keystore = KeyStore.getInstance(KEYSTORE);
    keystore.load(null);
    return keystore;
  }

  /** The key's hash: a key can hold characters a file name can't. */
  private static byte[] name(String key) throws GeneralSecurityException {
    return MessageDigest.getInstance("SHA-256").digest(key.getBytes(StandardCharsets.UTF_8));
  }

  private File file(String key) throws GeneralSecurityException {
    StringBuilder hex = new StringBuilder();
    for (byte each : name(key)) hex.append(String.format("%02x", each));
    return new File(folder, hex.toString());
  }

  private File[] files() {
    // A 64-character name is a value. AtomicFile keeps its own next to it while it writes.
    File[] files = folder.listFiles((dir, name) -> name.length() == 64);
    return files == null ? new File[0] : files;
  }

  @Nullable
  private byte[] read(String key) throws GeneralSecurityException, IOException {
    try {
      byte[] content = new AtomicFile(file(key)).readFully();
      if (content.length < 1 + IV_BYTES) throw new IOException("The stored value is cut short.");
      return content;
    } catch (FileNotFoundException e) {
      return null;
    }
  }

  private void write(String key, byte[] content) throws GeneralSecurityException, IOException {
    if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException("Can't make " + folder);
    AtomicFile file = new AtomicFile(file(key));
    FileOutputStream out = file.startWrite();
    try {
      out.write(content);
      file.finishWrite(out);
    } catch (IOException e) {
      file.failWrite(out);
      throw e;
    }
  }

  private static byte[] rest(ByteBuffer in) {
    byte[] rest = new byte[in.remaining()];
    in.get(rest);
    return rest;
  }
}
