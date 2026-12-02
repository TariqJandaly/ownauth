#!/usr/bin/env ruby
# Verify an ownauth JWT with only the jwt gem.
#
#   gem install jwt
#   ruby verify.rb http://localhost:3100 "$TOKEN"
#
# Note: reference implementation. Not executed in this repository because the
# build host has no Ruby toolchain.

require "json"
require "net/http"
require "uri"
require "jwt"

auth_url, token = ARGV[0], ARGV[1]
abort "usage: verify.rb <auth-url> <token>" unless auth_url && token
auth_url = auth_url.sub(%r{/$}, "")

uri = URI("#{auth_url}/api/auth/jwks")
set = JSON.parse(Net::HTTP.get(uri))
kid = JWT.decode(token, nil, false).last["kid"]
jwk = set["keys"].find { |k| k["kid"] == kid } or abort "no key for kid #{kid}"

key = JWT::JWK.import(jwk).public_key
begin
  payload, = JWT.decode(token, key, true, algorithm: "EdDSA",
                        iss: auth_url, verify_iss: true,
                        aud: auth_url, verify_aud: true)
rescue JWT::DecodeError => e
  puts JSON.generate(ok: false, error: e.class.name, detail: e.message)
  exit 1
end

puts JSON.pretty_generate(ok: true, user: { id: payload["sub"], email: payload["email"] })
