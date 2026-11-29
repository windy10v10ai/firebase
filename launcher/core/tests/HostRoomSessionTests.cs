using System;
using System.Collections.Generic;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Text;
using System.Threading;

namespace Windy10v10AI.Launcher.Tests
{
    static class HostRoomSessionTests
    {
        public static void RunAll()
        {
            RoomLifecycleAndScheduling();
            FailedPollRetainsJoinResults();
            StaleRepliesCannotChangeTheNextGame();
            CloseFollowsTheLastHeartbeat();
            SettlementStateFollowsTheCurrentGame();
            ProbesAndExcludedPlayersStayOutOfTheRoster();
            FullRoomTurnsAwayExtraJoins();
            FullRoomStillTakesProbesAndRejoins();
            EndedPlayersFreeTheirSlot();
            JoinerStopsWhenTheRoomIsFull();
            RejectedJoinerIsAnsweredWhereItSendsFrom();
            Console.WriteLine("PASS shared host room lifecycle, polling and retry");
        }
        static Dictionary<string, object> Opened()
        {
            return new Dictionary<string, object> { { "code", "AB12CD" }, { "token", "host-token" }, { "personaName", "host" }, { "joins", new object[0] } };
        }
        static void RoomLifecycleAndScheduling()
        {
            var time = DateTime.UtcNow;
            var calls = new List<Dictionary<string, object>>();
            using (var room = new HostRoomSession(new HostTunnel(), new HostRoster(), body => { calls.Add(body); return Opened(); }, () => time))
            {
                room.Map = "hard"; room.Configure(true, 4);
                room.Open(new Dictionary<string, object> { { "mapVersion", "first" } }, 123, false);
                Check(room.Code == "AB12CD" && room.Roster.Find("host").Status == PlayerStatus.InRoom, "opening retains authenticated room and host identity");
                Check(!room.Tunnel.GameReady, "opening does not release players before the server is ready");
                room.UpdateReadiness(false, true, false, false, time);
                Check(!room.Tunnel.GameReady, "host presence alone cannot bypass server readiness");
                room.UpdateReadiness(true, false, false, false, time);
                Check(room.Tunnel.GameReady, "server-only host releases guests when ready");
                Reject(() => room.NextGame("easy", "second"), "next game waits for results");
                room.Poll(); Check(room.NextPollAt == time.AddSeconds(5), "waiting room polls every five seconds");
                Check(!room.Poll(), "platform ticks do not multiply heartbeat requests");
                time = time.AddMinutes(6); room.Poll(); Check(room.NextPollAt == time.AddSeconds(5), "waiting room keeps the same interval after five minutes");
                room.Roster.Add(new RosterEntry { Key = "guest", SteamId = 456, Status = PlayerStatus.InRoom });
                room.Kick("host"); Check(room.Roster.Find("host") != null, "host cannot kick themselves");
                room.Kick("guest");
                Check(room.Roster.Find("guest") == null && ((long[])room.Snapshot()["kickedSteamIds"])[0] == 456, "kick removes the guest and persists exclusion");
                room.TrackServerLog("DOTA_GAMERULES_STATE_HERO_SELECTION");
                time = time.AddSeconds(5); room.Poll(); Check(room.NextPollAt == time.AddSeconds(120), "active game uses game heartbeat interval");
                Check(room.TrackServerLog("/api/game/end") && room.Ended && !room.Saved && room.Tunnel.GameEnded, "game end reaches guests before result completion");
                room.TrackServerLog("[Game] end game callback");
                room.NextGame("easy", "second");
                var state = room.Snapshot();
                Check(room.Game == 2 && !room.Started && !room.Ended && !room.Saved && !room.Tunnel.GameReady, "next game resets state without closing the room");
                Check(room.Code == "AB12CD" && (string)state["mapVersion"] == "second" && (string)state["map"] == "easy", "next game retains credentials and switches map version");
                time = time.AddMinutes(16); room.Poll();
                Check(room.Paused && false.Equals(calls[calls.Count - 1]["public"]), "idle room is hidden and polling pauses");
                var count = calls.Count; room.Poll(); Check(calls.Count == count, "paused room stops heartbeat traffic");
                room.Reopen(); room.Poll(); Check(!room.Paused && true.Equals(calls[calls.Count - 1]["public"]), "reopening republishes room settings");
                room.Close(); count = calls.Count; room.Poll();
                Check(calls.Count == count && true.Equals(calls[count - 1]["ended"]) && false.Equals(calls[count - 1]["public"]), "closing hides room and stops future polls");
            }
        }
        static void FailedPollRetainsJoinResults()
        {
            var time = DateTime.UtcNow;
            var calls = new List<Dictionary<string, object>>(); bool fail = true;
            using (var tunnel = new HostTunnel())
            using (var room = new HostRoomSession(tunnel, new HostRoster(), body =>
            {
                calls.Add(body);
                if (body.ContainsKey("code") && fail) { fail = false; throw new Exception("network"); }
                return Opened();
            }, () => time))
            {
                room.Open(new Dictionary<string, object>(), 123, true);
                var finished = (Action<string, string, string, int>)typeof(HostTunnel).GetField("JoinFinished", BindingFlags.Instance | BindingFlags.NonPublic).GetValue(tunnel);
                finished("guest", "direct", null, 20);
                room.Poll(); Check(room.Failures == 1, "poll failure is recorded");
                time = time.AddSeconds(5); room.Poll();
                Check(((Dictionary<string, object>[])calls[1]["results"]).Length == 1 && ((Dictionary<string, object>[])calls[2]["results"]).Length == 1, "failed join results are retried");
                time = time.AddSeconds(5); room.Poll();
                Check(((Dictionary<string, object>[])calls[3]["results"]).Length == 0 && room.Failures == 0, "acknowledged results are removed");
            }
        }
        static void StaleRepliesCannotChangeTheNextGame()
        {
            var time = DateTime.UtcNow; HostRoomSession room = null; bool advance = false;
            var guest = new Dictionary<string, object> { { "joinId", "late" }, { "joinToken", "late-token" }, { "steamId", 456 }, { "candidates", new object[0] } };
            using (room = new HostRoomSession(new HostTunnel(), new HostRoster(), body =>
            {
                if (advance)
                {
                    advance = false;
                    room.TrackServerLog("/api/game/end\n[Game] end game callback");
                    room.NextGame("hard", "second");
                    var reply = Opened(); reply["joins"] = new object[] { guest }; return reply;
                }
                return Opened();
            }, () => time))
            {
                room.Open(new Dictionary<string, object>(), 123, true);
                advance = true; room.Poll();
                Check(room.Game == 2 && room.Roster.Find("late") == null && !room.Tunnel.GameReady, "old heartbeat reply cannot add joiners to the next game");
                room.Close();
                Check(!room.Poll(), "closed session cannot resume polling");
            }
        }
        static void CloseFollowsTheLastHeartbeat()
        {
            var entered = new ManualResetEvent(false);
            var release = new ManualResetEvent(false);
            var hidden = new ManualResetEvent(false);
            var calls = new List<Dictionary<string, object>>();
            using (var room = new HostRoomSession(new HostTunnel(), new HostRoster(), body =>
            {
                calls.Add(body);
                if (body.ContainsKey("code") && false.Equals(body["ended"])) { entered.Set(); if (!release.WaitOne(3000)) throw new Exception("heartbeat was not released"); }
                if (body.ContainsKey("code") && true.Equals(body["ended"])) hidden.Set();
                return Opened();
            }, () => DateTime.UtcNow))
            {
                room.Configure(true, 4); room.Open(new Dictionary<string, object>(), 123, true);
                var poll = new Thread(() => room.Poll()); poll.Start();
                Check(entered.WaitOne(3000), "heartbeat reaches the request");
                Check(!room.Poll(), "another platform tick cannot overlap an in-flight heartbeat");
                var close = new Thread(room.Close); close.Start();
                Check(!hidden.WaitOne(100), "closing waits for the in-flight heartbeat");
                release.Set();
                Check(poll.Join(3000) && close.Join(3000), "heartbeat and close both finish");
                var last = calls[calls.Count - 1];
                Check(hidden.WaitOne(0) && false.Equals(last["public"]) && true.Equals(last["ended"]), "final request hides the room after its last heartbeat");
                Check(!room.Poll(), "late ticks cannot reopen a closed room");
            }
            entered.Dispose(); release.Dispose(); hidden.Dispose();
        }
        static void SettlementStateFollowsTheCurrentGame()
        {
            using (var room = new HostRoomSession(new HostTunnel(), new HostRoster(), body => Opened(), () => DateTime.UtcNow))
            {
                room.Open(new Dictionary<string, object>(), 123, true);
                room.TrackServerLog("/api/game/end\n[Game] end game callback");
                room.SetSettlement(1, SettlementState.Sending);
                Check(room.Settlement == SettlementState.Sending && room.Tunnel.Settlement == (int)SettlementState.Sending, "the host shares its current settlement state");
                room.SetSettlement(2, SettlementState.SentAll);
                Check(room.Settlement == SettlementState.Sending, "a packet for another game cannot change this one");
                room.NextGame("easy", "second");
                Check(room.Settlement == SettlementState.None && room.Tunnel.Settlement == 0, "the next game clears the settlement state");
                room.SetSettlement(1, SettlementState.Failed);
                Check(room.Settlement == SettlementState.None, "a late state for the finished game is rejected");
                room.SetSettlement(2, SettlementState.SentAll);
                Check(room.Settlement == SettlementState.SentAll, "the current game accepts its own state");
            }
        }
        static void ProbesAndExcludedPlayersStayOutOfTheRoster()
        {
            Func<string, long, bool, Dictionary<string, object>> join = (id, steam, probe) => new Dictionary<string, object>
            { { "joinId", id }, { "joinToken", id + "-token" }, { "steamId", steam }, { "probe", probe }, { "candidates", new object[0] } };
            using (var room = new HostRoomSession(new HostTunnel(), new HostRoster(), body =>
            {
                var reply = Opened();
                reply["joins"] = new object[] { join("probe", 0, true), join("kicked", 456, false), join("guest", 789, false) };
                return reply;
            }, () => DateTime.UtcNow))
            {
                room.Open(new Dictionary<string, object>(), 123, true);
                room.Roster.Add(new RosterEntry { Key = "old", SteamId = 456, Status = PlayerStatus.InRoom }); room.Kick("old");
                room.Poll();
                Check(room.Roster.Find("probe") == null && room.Roster.Find("kicked") == null && room.Roster.Find("guest") != null, "browser probes and excluded players are not roster members");
                var players = (long[])room.Snapshot()["players"];
                Check(players.Length == 1 && players[0] == 789, "heartbeat includes only current guests");
            }
        }
        // 代替加入者，记下房主发来的「已满」包
        sealed class Listener : IDisposable
        {
            readonly UdpClient socket = new UdpClient(new IPEndPoint(IPAddress.Loopback, 0));
            readonly List<string> full = new List<string>();
            public Listener()
            {
                Platform.KeepPrivate(socket.Client);
                new Thread(() =>
                {
                    try
                    {
                        while (true)
                        {
                            var from = new IPEndPoint(IPAddress.Any, 0);
                            var data = socket.Receive(ref from);
                            if (data.Length > 1 && data[0] == Packet.Full) lock (full) full.Add(Encoding.ASCII.GetString(data, 1, data.Length - 1));
                        }
                    }
                    catch (Exception) { }
                })
                { IsBackground = true }.Start();
            }
            public string Candidate { get { return PathType.Lan + ":127.0.0.1:" + ((IPEndPoint)socket.Client.LocalEndPoint).Port; } }
            public bool Received(string token) { lock (full) return full.Contains(token); }
            public void Dispose() { socket.Close(); }
        }
        static Dictionary<string, object> Join(string id, long steam, bool probe, Listener listener)
        {
            return new Dictionary<string, object> { { "joinId", id }, { "joinToken", id + "-token" }, { "steamId", steam }, { "probe", probe }, { "candidates", new object[] { listener.Candidate } } };
        }
        // 上限 4，房主加两名玩家在房里，每次轮询交出 joins 里排着的加入
        static HostRoomSession FullRoom(List<object> joins)
        {
            var room = new HostRoomSession(new HostTunnel(0), new HostRoster(), body =>
            {
                var reply = Opened(); reply["joins"] = joins.ToArray(); joins.Clear(); return reply;
            }, () => DateTime.UtcNow);
            room.Configure(false, 4);
            room.Open(new Dictionary<string, object>(), 123, true);
            room.Roster.Add(new RosterEntry { Key = "a", SteamId = 201, Status = PlayerStatus.InRoom });
            room.Roster.Add(new RosterEntry { Key = "b", SteamId = 202, Status = PlayerStatus.Loading });
            return room;
        }
        static bool Pending(HostRoomSession room, string token)
        {
            var joinIds = (Dictionary<string, string>)typeof(HostTunnel).GetField("joinIds", BindingFlags.Instance | BindingFlags.NonPublic).GetValue(room.Tunnel);
            lock (typeof(HostTunnel).GetField("sync", BindingFlags.Instance | BindingFlags.NonPublic).GetValue(room.Tunnel)) return joinIds.ContainsKey(token);
        }
        static void FullRoomTurnsAwayExtraJoins()
        {
            var joins = new List<object>();
            using (var first = new Listener()) using (var second = new Listener()) using (var third = new Listener()) using (var host = new Listener())
            using (var room = FullRoom(joins))
            {
                joins.AddRange(new object[] { Join("j1", 301, false, first), Join("j2", 302, false, second), Join("j3", 303, false, third) });
                room.Poll();
                Check(room.Roster.ActiveCount() == 4 && room.Roster.Find("j1") != null && room.Roster.Find("j2") == null && room.Roster.Find("j3") == null, "only the free slot is taken by simultaneous joins");
                Wait(() => second.Received("j2-token") && third.Received("j3-token"), "joins beyond the limit are told the room is full");
                Check(!first.Received("j1-token") && Pending(room, "j1-token") && !Pending(room, "j2-token") && !Pending(room, "j3-token"), "rejected joins open no session");
                joins.Add(Join("j4", 123, false, host));
                room.Reopen(); room.Poll();
                Check(room.Roster.ActiveCount() == 4 && room.Roster.Find("j4") == null, "a join with the host's Steam ID cannot take a full room");
                Wait(() => host.Received("j4-token"), "the host's Steam ID is told the room is full");
            }
        }
        static void FullRoomStillTakesProbesAndRejoins()
        {
            var joins = new List<object>();
            using (var probe = new Listener()) using (var rejoin = new Listener()) using (var room = FullRoom(joins))
            {
                room.Roster.Add(new RosterEntry { Key = "c", SteamId = 203, Status = PlayerStatus.InRoom });
                joins.AddRange(new object[] { Join("p1", 0, true, probe), Join("r1", 202, false, rejoin) });
                room.Poll();
                Check(Pending(room, "p1-token") && room.Roster.Find("p1") == null, "a probe still measures a full room without a roster slot");
                Check(room.Roster.ActiveCount() == 4 && room.Roster.Find("r1") != null && room.Roster.Find("b") == null, "a player rejoining takes back their own row in a full room");
                Thread.Sleep(500);
                Check(!probe.Received("p1-token") && !rejoin.Received("r1-token"), "probes and rejoins are not told the room is full");
            }
        }
        static void EndedPlayersFreeTheirSlot()
        {
            foreach (var ended in new[] { PlayerStatus.Left, PlayerStatus.Failed })
            {
                var joins = new List<object>();
                using (var late = new Listener()) using (var room = FullRoom(joins))
                {
                    room.Roster.Add(new RosterEntry { Key = "c", SteamId = 203, Status = PlayerStatus.InRoom });
                    room.Roster.SetStatus("c", ended);
                    joins.Add(Join("n1", 304, false, late));
                    room.Poll();
                    Check(room.Roster.Find("n1") != null && room.Roster.ActiveCount() == 4, "a player who ended as " + ended + " no longer holds a slot");
                }
            }
            var kickJoins = new List<object>();
            using (var late = new Listener()) using (var room = FullRoom(kickJoins))
            {
                room.Roster.Add(new RosterEntry { Key = "c", SteamId = 203, Status = PlayerStatus.InRoom });
                room.Kick("c");
                kickJoins.Add(Join("n2", 305, false, late));
                room.Poll();
                Check(room.Roster.Find("n2") != null && room.Roster.ActiveCount() == 4, "a kicked player no longer holds a slot");
            }
        }
        static void SendFull(UdpClient sender, IPEndPoint to, string token)
        {
            var packet = Encoding.ASCII.GetBytes(" " + token);
            packet[0] = Packet.Full;
            sender.Send(packet, packet.Length, to);
        }
        static IPEndPoint Address(Tunnel tunnel)
        {
            var socket = (UdpClient)typeof(Tunnel).GetField("Socket", BindingFlags.NonPublic | BindingFlags.Instance).GetValue(tunnel);
            return new IPEndPoint(IPAddress.Loopback, ((IPEndPoint)socket.Client.LocalEndPoint).Port);
        }
        static void JoinerStopsWhenTheRoomIsFull()
        {
            using (var sender = new UdpClient(new IPEndPoint(IPAddress.Loopback, 0)))
            using (var join = new JoinTunnel())
            {
                Platform.KeepPrivate(sender.Client);
                join.Start();
                var hosts = new List<Candidate> { new Candidate(PathType.Lan, (IPEndPoint)sender.Client.LocalEndPoint) };
                string path = "unset";
                var connect = new Thread(() => path = join.Connect("mine-token", hosts, null));
                connect.Start();
                SendFull(sender, Address(join), "other-token");
                Check(!connect.Join(1000) && !join.Full, "another join's full packet does not stop this handshake");
                SendFull(sender, Address(join), "mine-token");
                Check(connect.Join(2000) && path == null && join.Full && !join.Kicked, "a joiner turned away for a full room stops before its handshake times out");
            }
            using (var sender = new UdpClient(new IPEndPoint(IPAddress.Loopback, 0)))
            {
                Platform.KeepPrivate(sender.Client);
                JoinTunnel created = null;
                var options = new JoinRoomSessionOptions
                {
                    CreateTunnel = () => created = new JoinTunnel(),
                    Gather = tunnel => new List<Candidate>(),
                    JoinRoom = (code, body) =>
                    {
                        // 房主可能在加入者开始握手之前就已经拒绝
                        SendFull(sender, Address(created), "early-token");
                        Thread.Sleep(200);
                        return new Dictionary<string, object> { { "joinToken", "early-token" }, { "hostCandidates", new object[] { PathType.Lan + ":127.0.0.1:" + ((IPEndPoint)sender.Client.LocalEndPoint).Port } } };
                    },
                };
                using (var session = new JoinRoomSession(options))
                {
                    session.Prepare(null, CancellationToken.None);
                    session.Open("ABCDEF", 456, null, CancellationToken.None);
                    string code = null;
                    try { session.Connect(CancellationToken.None); }
                    catch (RoomError error) { code = error.Code; }
                    Check(code == "room_full", "a join turned away before its handshake ends as room full");
                }
            }
            Check(JoinRoomSession.ErrorText("room_full") == Strings.RoomFull, "a full room shows the room full message");
        }
        static void RejectedJoinerIsAnsweredWhereItSendsFrom()
        {
            using (var host = new HostTunnel(0))
            using (var joiner = new UdpClient(new IPEndPoint(IPAddress.Loopback, 0)))
            {
                Platform.KeepPrivate(joiner.Client);
                joiner.Client.ReceiveTimeout = 2000;
                host.Start();
                host.Reject("late-token", new List<Candidate>());
                var hello = Encoding.ASCII.GetBytes(" late-token");
                hello[0] = Packet.Hello;
                joiner.Send(hello, hello.Length, Address(host));
                var from = new IPEndPoint(IPAddress.Any, 0);
                var reply = joiner.Receive(ref from);
                Check(reply[0] == Packet.Full && Encoding.ASCII.GetString(reply, 1, reply.Length - 1) == "late-token", "a rejected joiner reaching the host from an unlisted address is told the room is full");
            }
        }
        static void Wait(Func<bool> ready, string failure)
        {
            var deadline = DateTime.UtcNow.AddSeconds(5);
            while (DateTime.UtcNow < deadline) { if (ready()) return; Thread.Sleep(20); }
            throw new Exception(failure);
        }
        static void Reject(Action action, string message) { try { action(); } catch { return; } throw new Exception(message); }
        static void Check(bool condition, string message) { if (!condition) throw new Exception(message); }
    }
}
