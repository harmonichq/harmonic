"""The sign-in proof (#534): Harmonic signs a synthetic user in through a real Authelia.

CI's ``sign-in`` job runs it; nothing here is collected by pytest. Two parts:

* ``authelia_config`` writes a complete Authelia configuration, every secret,
  key and certificate generated fresh per run;
* ``proof`` walks a sign-in to Harmonic, served over the synthetic QA store
  with ``--no-fetch``, over HTTP and prints each hop.

Every name, address and domain is synthetic: CI logs are public.
"""
