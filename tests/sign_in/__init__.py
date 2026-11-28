"""The sign-in proof (#534, piece 1): a real password sign-in through Authelia.

CI's ``sign-in`` job runs it; nothing here is collected by pytest. Three parts:

* ``authelia_config`` writes a complete Authelia configuration, every secret,
  key and certificate generated fresh per run;
* ``relying_party`` is a throwaway FastAPI app that signs in through Authlib;
* ``proof`` walks the sign-in over HTTP against both and prints each hop.

Every name, address and domain is synthetic: CI logs are public.
"""
