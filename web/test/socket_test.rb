# frozen_string_literal: true

require "minitest/autorun"
require "open3"
require "pathname"
require "tmpdir"

class SocketTest < Minitest::Test
   ROOT = Pathname.new(__dir__).join("..").realpath

   def test_secure_endpoint_frames_bytes_and_control_state
      Dir.mktmpdir("tuf-socket-") do |directory|
         bundle = File.join(directory, "socket.cjs")
         _output, error, status = Open3.capture3(
            ROOT.join("node_modules/.bin/esbuild").to_s,
            ROOT.join("../obsidian/socket.js").to_s,
            "--bundle",
            "--platform=node",
            "--format=cjs",
            "--outfile=#{bundle}"
         )
         assert_predicate status, :success?, error

         script = <<~'JS'
            const assert = require("node:assert/strict");
            const { TerminalSocket, createTerminalSession, terminalDimensions, terminalEndpoint, terminalSession, terminalToken } = require(process.argv[1]);

            class Socket {
               constructor(endpoint, protocols) {
                  this.endpoint = endpoint;
                  this.protocols = protocols;
                  this.readyState = 0;
                  this.listeners = {};
                  this.sent = [];
                  Socket.last = this;
               }

               addEventListener(name, listener) {
                  (this.listeners[name] ||= []).push(listener);
               }

               emit(name, event = {}) {
                  if (name === "open") this.readyState = 1;
                  for (const listener of this.listeners[name] || []) listener(event);
               }

               send(value) {
                  this.sent.push(value);
               }

               close() {
                  this.readyState = 3;
               }
            }

            for (const good of ["wss://terminal.example/session", "ws://localhost:7681/", "ws://127.0.0.1/", "ws://[::1]:9/"]) assert.equal(terminalEndpoint(` ${good} `), good);
            for (const bad of ["", undefined, "terminal", "ws://terminal.example/", "ws://localhost.example/", "https://terminal.example/", "wss://a:b@terminal.example/"]) assert.equal(terminalEndpoint(bad), null);
            for (const [endpoint, token] of [["", "a".repeat(32)], ["wss://terminal.example/", ""]]) {
               assert.throws(() => new TerminalSocket(endpoint, token, {}, Socket).open({}, "b".repeat(32)), /invalid/);
            }
            assert.equal(Socket.last, undefined);
            assert.equal(terminalToken("a".repeat(32)), "a".repeat(32));
            assert.equal(terminalToken("short"), null);
            assert.equal(terminalSession("b".repeat(32)), "b".repeat(32));
            assert.equal(terminalSession("short"), null);
            assert.equal(createTerminalSession({ getRandomValues: value => value.fill(10) }), "0a".repeat(16));
            assert.deepEqual(terminalDimensions({ columns: 0, rows: 31.6, pixelWidth: 401.2 }), {
               columns: 1,
               rows: 32,
               pixelWidth: 401,
               pixelHeight: 0
            });

            const output = [];
            const messages = [];
            const transport = new TerminalSocket("wss://terminal.example/session", "a".repeat(32), {
               output: value => output.push(Array.from(value)),
               message: value => messages.push(value)
            }, Socket);
            transport.open({ columns: 80, rows: 24, pixelWidth: 800, pixelHeight: 600 }, "b".repeat(32));
            Socket.last.emit("open");
            transport.write(Uint8Array.of(0, 255));
            transport.resize({ columns: 100, rows: 40, pixelWidth: 1200, pixelHeight: 800 });
            Socket.last.emit("message", { data: Uint8Array.of(1, 2, 255).buffer });
            Socket.last.emit("message", { data: '{"type":"ready"}' });

            assert.deepEqual(JSON.parse(Socket.last.sent[0]), {
               type: "open",
               session: "b".repeat(32),
               columns: 80,
               rows: 24,
               pixelWidth: 800,
               pixelHeight: 600
            });
            assert.equal(Socket.last.endpoint, "wss://terminal.example/session");
            assert.deepEqual(Socket.last.protocols, ["terminal.v1", `terminal.auth.${"a".repeat(32)}`]);
            assert.deepEqual(Array.from(Socket.last.sent[1]), [0, 255]);
            assert.equal(JSON.parse(Socket.last.sent[2]).type, "resize");
            assert.deepEqual(output, [[1, 2, 255]]);
            assert.deepEqual(messages, [{ type: "ready" }]);
            console.log("socket ok");
         JS
         output, error, status = Open3.capture3("node", "-e", script, bundle)
         assert_predicate status, :success?, error
         assert_equal "socket ok\n", output
      end
   end
end
