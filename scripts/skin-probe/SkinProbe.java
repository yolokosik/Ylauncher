// Headless compatibility probe: genuine Mojang authlib + genuine authlib-injector.
// Reflection supports both the pre-1.20.2 and modern public authlib APIs.
import java.lang.reflect.*;
import java.net.*;
import java.security.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;

class SkinProbe {
  public static void main(String[] args) throws Exception {
    String name = args[0]; UUID expectedId = UUID.fromString(args[1]);
    Object auth = Class.forName("com.mojang.authlib.yggdrasil.YggdrasilAuthenticationService")
      .getConstructor(java.net.Proxy.class).newInstance(java.net.Proxy.NO_PROXY);
    Class<?> authType = auth.getClass();
    if (args[2].equals("lookup")) {
      Object repo = authType.getMethod("createProfileRepository").invoke(auth);
      Class<?> callbackType = Class.forName("com.mojang.authlib.ProfileLookupCallback");
      AtomicReference<Object> found = new AtomicReference<>();
      AtomicReference<Throwable> failed = new AtomicReference<>();
      CountDownLatch done = new CountDownLatch(1);
      Object callback = java.lang.reflect.Proxy.newProxyInstance(callbackType.getClassLoader(), new Class<?>[]{callbackType}, (p, m, a) -> {
        if (m.getName().equals("onProfileLookupSucceeded")) { found.set(a[0]); done.countDown(); }
        if (m.getName().equals("onProfileLookupFailed")) { failed.set((Throwable)a[a.length - 1]); done.countDown(); }
        return null;
      });
      Method lookup = Arrays.stream(Class.forName("com.mojang.authlib.GameProfileRepository").getMethods())
        .filter(m -> m.getName().equals("findProfilesByNames")).findFirst().orElseThrow();
      if (lookup.getParameterCount() == 3) {
        Object minecraft = Class.forName("com.mojang.authlib.Agent").getField("MINECRAFT").get(null);
        lookup.invoke(repo, new String[]{name}, minecraft, callback);
      } else lookup.invoke(repo, new String[]{name}, callback);
      if (!done.await(10, TimeUnit.SECONDS) || found.get() == null) throw new AssertionError("Name -> UUID lookup failed", failed.get());
      UUID resolved = (UUID) found.get().getClass().getMethod("getId").invoke(found.get());
      if (!resolved.equals(expectedId)) throw new AssertionError("Wrong UUID from name lookup: " + resolved);
      System.out.println("NAME_LOOKUP_OK " + resolved);
    }
    Object session = authType.getMethod("createMinecraftSessionService").invoke(auth);
    Class<?> sessionType = Class.forName("com.mojang.authlib.minecraft.MinecraftSessionService");
    Class<?> gameProfileType = Class.forName("com.mojang.authlib.GameProfile");
    Object profile;
    Object skin;
    Object joined = null;
    if (args[2].equals("joined")) {
      Method method = Arrays.stream(sessionType.getMethods()).filter(m -> m.getName().equals("hasJoinedServer")).findFirst().orElseThrow();
      Object who = method.getParameterTypes()[0] == String.class ? name : gameProfileType.getConstructor(UUID.class, String.class).newInstance(expectedId, name);
      joined = method.invoke(session, who, "fixture-server-id", null);
      if (joined == null) throw new AssertionError("Missing hasJoined profile");
    }
    try {
      Method fetch = sessionType.getMethod("fetchProfile", UUID.class, boolean.class);
      Object result = joined != null ? joined : fetch.invoke(session, expectedId, true);
      if (result == null) throw new AssertionError("Missing signed profile");
      profile = result.getClass().getMethod("profile").invoke(result);
      Object textures = sessionType.getMethod("getTextures", gameProfileType).invoke(session, profile);
      Object state = textures.getClass().getMethod("signatureState").invoke(textures);
      System.out.println("TEXTURE_SIGNATURE " + state);
      if (!state.toString().equals("SIGNED")) throw new AssertionError("Skin texture was not securely signed: " + state);
      skin = textures.getClass().getMethod("skin").invoke(textures);
    } catch (NoSuchMethodException oldApi) {
      Object empty = gameProfileType.getConstructor(UUID.class, String.class).newInstance(expectedId, name);
      profile = joined != null ? joined : sessionType.getMethod("fillProfileProperties", gameProfileType, boolean.class).invoke(session, empty, true);
      Map<?, ?> textures = (Map<?, ?>) sessionType.getMethod("getTextures", gameProfileType, boolean.class).invoke(session, profile, true);
      skin = textures.entrySet().stream().filter(e -> e.getKey().toString().equals("SKIN")).map(Map.Entry::getValue).findFirst().orElse(null);
      System.out.println("SECURE_TEXTURES_CHECKED");
    }
    if (skin == null) throw new AssertionError("Mojang authlib rejected/omitted the offline skin");
    String url = (String)skin.getClass().getMethod("getUrl").invoke(skin);
    String model = (String)skin.getClass().getMethod("getMetadata", String.class).invoke(skin, "model");
    if (!"slim".equals(model)) throw new AssertionError("Slim metadata lost: " + model);
    byte[] bytes;
    try (var in = new URI(url).toURL().openStream()) { bytes = in.readAllBytes(); }
    String hash = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
    if (!hash.equals(args[3])) throw new AssertionError("Wrong downloaded PNG contents");
    System.out.println("SIGNED_SKIN_PNG_OK model=" + model + " sha256=" + hash);
  }
}
