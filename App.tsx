import React, { useState, useRef, useEffect, ChangeEvent } from 'react';
import { UploadIcon, PlayIcon, PauseIcon, CloseIcon, CaptureIcon, FullscreenIcon, ExitFullscreenIcon, SaveIcon, TrashIcon } from './components/icons';
import { formatTime } from './utils/formatTime';

// --- Type Definitions ---
type SavedLoop = {
  id: number;
  start: number;
  end: number;
};


// --- Helper Components (defined outside main App component to prevent re-renders) ---

interface VideoUploadProps {
  onUpload: (file: File) => void;
}

const VideoUpload: React.FC<VideoUploadProps> = ({ onUpload }) => {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onUpload(e.target.files[0]);
    }
  };
  
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setIsDragging(true);
    } else if (e.type === 'dragleave') {
      setIsDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        if(e.dataTransfer.files[0].type.startsWith('video/')) {
            onUpload(e.dataTransfer.files[0]);
        } else {
            alert('Please upload a valid video file.');
        }
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div 
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`relative flex flex-col items-center justify-center w-full p-12 border-4 border-dashed rounded-lg transition-colors duration-300 cursor-pointer 
        ${isDragging ? 'border-indigo-400 bg-gray-700' : 'border-gray-600 hover:border-gray-500 bg-gray-800'}`}>
        <input
          ref={inputRef}
          type="file"
          accept="video/*"
          className="hidden"
          onChange={handleFileChange}
        />
        <UploadIcon className="w-16 h-16 mb-4 text-gray-400"/>
        <p className="text-lg font-semibold text-gray-300">Drag & drop a video file here</p>
        <p className="text-gray-500">or click to select a file</p>
      </div>
    </div>
  );
};

interface VideoEditorProps {
  videoFile: File;
  onClear: () => void;
}

const speedOptions = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.25, 1.5, 1.75, 2];

const VideoEditor: React.FC<VideoEditorProps> = ({ videoFile, onClear }) => {
    const [videoSrc, setVideoSrc] = useState<string | null>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const videoContainerRef = useRef<HTMLDivElement>(null);
    const initialUrlParamsApplied = useRef(false);

    const [isPlaying, setIsPlaying] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [duration, setDuration] = useState(0);
    const [currentTime, setCurrentTime] = useState(0);
    const [playbackRate, setPlaybackRate] = useState(1);
    const [loopStart, setLoopStart] = useState(0);
    const [loopEnd, setLoopEnd] = useState(0);
    const [savedLoops, setSavedLoops] = useState<SavedLoop[]>([]);

    // State for text inputs
    const [loopStartText, setLoopStartText] = useState('00:00.00');
    const [loopEndText, setLoopEndText] = useState('00:00.00');
    
    // Load video source
    useEffect(() => {
        const url = URL.createObjectURL(videoFile);
        setVideoSrc(url);

        return () => {
            URL.revokeObjectURL(url);
        };
    }, [videoFile]);

    // Load saved loops from Local Storage
    useEffect(() => {
        if (!videoFile) return;
        try {
            const storedLoops = localStorage.getItem(videoFile.name);
            if (storedLoops) {
                setSavedLoops(JSON.parse(storedLoops));
            } else {
                setSavedLoops([]);
            }
        } catch (error) {
            console.error("Failed to load loops from local storage:", error);
            setSavedLoops([]);
        }
    }, [videoFile]);
    
    const updateSavedLoops = (loops: SavedLoop[]) => {
        setSavedLoops(loops);
        try {
            localStorage.setItem(videoFile.name, JSON.stringify(loops));
        } catch (error) {
            console.error("Failed to save loops to local storage:", error);
        }
    };


    const parseTimeToSeconds = (timeStr: string): number | null => {
        if (!isNaN(Number(timeStr)) && !timeStr.includes(':')) {
            const seconds = parseFloat(timeStr);
            return seconds >= 0 ? seconds : null;
        }
        const parts = timeStr.split(':');
        if (parts.length === 2) {
            const minutes = parseInt(parts[0], 10);
            const seconds = parseFloat(parts[1]);
            if (!isNaN(minutes) && minutes >= 0 && !isNaN(seconds) && seconds >= 0) {
                return minutes * 60 + seconds;
            }
        }
        return null;
    };

    const handleLoadedMetadata = () => {
        if (videoRef.current && !initialUrlParamsApplied.current) {
            const videoDuration = videoRef.current.duration;
            setDuration(videoDuration);

            const params = new URLSearchParams(window.location.search);
            const startFromUrl = params.get('start');
            const endFromUrl = params.get('end');

            let newStart = 0;
            if (startFromUrl) {
                const parsedStart = parseFloat(startFromUrl);
                if (!isNaN(parsedStart) && parsedStart >= 0 && parsedStart < videoDuration) {
                    newStart = parsedStart;
                }
            }
            
            let newEnd = videoDuration;
            if (endFromUrl) {
                const parsedEnd = parseFloat(endFromUrl);
                if (!isNaN(parsedEnd) && parsedEnd > newStart && parsedEnd <= videoDuration) {
                    newEnd = parsedEnd;
                }
            } else {
                newEnd = videoDuration;
            }

            setLoopStart(newStart);
            setLoopEnd(newEnd);

            setLoopStartText(formatTime(newStart));
            setLoopEndText(formatTime(newEnd));
            initialUrlParamsApplied.current = true;
        }
    };
    
    const handleTimeUpdate = () => {
        if (videoRef.current) {
            const current = videoRef.current.currentTime;
            setCurrentTime(current);
            if (loopEnd > loopStart && current >= loopEnd) {
                videoRef.current.currentTime = loopStart;
            }
        }
    };

    useEffect(() => {
        if (!videoRef.current) return;
        if (isPlaying) {
            videoRef.current.play().catch(error => console.error("Error playing video:", error));
        } else {
            videoRef.current.pause();
        }
    }, [isPlaying, videoSrc]);

    useEffect(() => {
        if (videoRef.current) {
            videoRef.current.playbackRate = playbackRate;
        }
    }, [playbackRate]);

    // Update URL params when loop points change (debounced)
    useEffect(() => {
        if (!initialUrlParamsApplied.current || duration === 0) return;

        const handler = setTimeout(() => {
            const params = new URLSearchParams();
            // Only set params if they are not default
            if (loopStart > 0.01) {
                params.set('start', loopStart.toFixed(2));
            }
            if (loopEnd < duration - 0.01) {
                 params.set('end', loopEnd.toFixed(2));
            }
            const newUrl = params.toString() ? `${window.location.pathname}?${params.toString()}` : window.location.pathname;
            window.history.replaceState({ path: newUrl }, '', newUrl);
        }, 500);

        return () => {
            clearTimeout(handler);
        };
    }, [loopStart, loopEnd, duration]);

    useEffect(() => {
        setLoopStartText(formatTime(loopStart));
    }, [loopStart]);

    useEffect(() => {
        setLoopEndText(formatTime(loopEnd));
    }, [loopEnd]);

    const handleToggleFullscreen = () => {
        if (!videoContainerRef.current) return;
        if (!document.fullscreenElement) {
            videoContainerRef.current.requestFullscreen().catch((err) => {
                alert(`Error attempting to enable full-screen mode: ${err.message} (${err.name})`);
            });
        } else {
            document.exitFullscreen();
        }
    };
    
    useEffect(() => {
        const onFullscreenChange = () => {
            setIsFullscreen(!!document.fullscreenElement);
        };
        document.addEventListener('fullscreenchange', onFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
    }, []);

    // Keyboard shortcuts
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            // Ignore shortcuts if an input field is focused
            if ((e.target as HTMLElement).tagName === 'INPUT') {
                return;
            }

            switch (e.code) {
                case 'Space':
                    e.preventDefault();
                    setIsPlaying(prev => !prev);
                    break;
                case 'ArrowUp':
                    e.preventDefault();
                    setPlaybackRate(currentRate => {
                        const currentIndex = speedOptions.indexOf(currentRate);
                        if (currentIndex >= 0 && currentIndex < speedOptions.length - 1) {
                            return speedOptions[currentIndex + 1];
                        }
                        return currentRate;
                    });
                    break;
                case 'ArrowDown':
                    e.preventDefault();
                    setPlaybackRate(currentRate => {
                        const currentIndex = speedOptions.indexOf(currentRate);
                        if (currentIndex > 0) {
                            return speedOptions[currentIndex - 1];
                        }
                        return currentRate;
                    });
                    break;
            }
        };

        document.addEventListener('keydown', handleKeyDown);

        return () => {
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, []); // Empty dependency array is correct as setters are stable and speedOptions is a constant.


    const handleLoopStartChange = (e: ChangeEvent<HTMLInputElement>) => {
        const newStart = parseFloat(e.target.value);
        if (newStart < loopEnd) {
            setLoopStart(newStart);
        }
    };

    const handleLoopEndChange = (e: ChangeEvent<HTMLInputElement>) => {
        const newEnd = parseFloat(e.target.value);
        if (newEnd > loopStart) {
            setLoopEnd(newEnd);
        }
    };

    const handleLoopStartTextChange = (e: ChangeEvent<HTMLInputElement>) => setLoopStartText(e.target.value);
    const processLoopStartUpdate = () => {
        const newStart = parseTimeToSeconds(loopStartText);
        if (newStart !== null && newStart < loopEnd && newStart <= duration) {
            setLoopStart(newStart);
        } else {
            setLoopStartText(formatTime(loopStart));
        }
    };
    const handleLoopStartBlur = () => processLoopStartUpdate();
    const handleLoopStartKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            processLoopStartUpdate();
            e.currentTarget.blur();
        }
    };

    const handleLoopEndTextChange = (e: ChangeEvent<HTMLInputElement>) => setLoopEndText(e.target.value);
    const processLoopEndUpdate = () => {
        const newEnd = parseTimeToSeconds(loopEndText);
        if (newEnd !== null && newEnd > loopStart && newEnd <= duration) {
            setLoopEnd(newEnd);
        } else {
            setLoopEndText(formatTime(loopEnd));
        }
    };
    const handleLoopEndBlur = () => processLoopEndUpdate();
    const handleLoopEndKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            processLoopEndUpdate();
            e.currentTarget.blur();
        }
    };
    
    const handleSeek = (e: ChangeEvent<HTMLInputElement>) => {
        if(videoRef.current) {
            const time = parseFloat(e.target.value);
            videoRef.current.currentTime = time;
            setCurrentTime(time);
        }
    };

    const handleSetLoopStart = () => {
        if (currentTime < loopEnd) {
            setLoopStart(currentTime);
        } else {
            // If setting start after end, reset end to duration
            setLoopStart(currentTime);
            setLoopEnd(duration);
        }
    };

    const handleSetLoopEnd = () => {
        if (currentTime > loopStart) {
            setLoopEnd(currentTime);
        } else {
             // If setting end before start, reset start to 0
            setLoopEnd(currentTime);
            setLoopStart(0);
        }
    };

    const handleSaveLoop = () => {
        if (loopEnd <= loopStart) {
            alert("The loop end time must be after the start time.");
            return;
        }

        const newLoop = { start: loopStart, end: loopEnd, id: Date.now() };
        const isDuplicate = savedLoops.some(
            loop => loop.start.toFixed(2) === newLoop.start.toFixed(2) && loop.end.toFixed(2) === newLoop.end.toFixed(2)
        );

        if (isDuplicate) {
            alert("This loop is already saved.");
            return;
        }

        const updatedLoops = [...savedLoops, newLoop].sort((a, b) => a.start - b.start);
        updateSavedLoops(updatedLoops);
    };

    const handleApplyLoop = (loop: SavedLoop) => {
        setLoopStart(loop.start);
        setLoopEnd(loop.end);
    };

    const handleDeleteLoop = (loopId: number) => {
        if (window.confirm("Are you sure you want to delete this saved loop?")) {
            const updatedLoops = savedLoops.filter(loop => loop.id !== loopId);
            updateSavedLoops(updatedLoops);
        }
    };
  
    return (
        <div className="w-full max-w-4xl mx-auto bg-gray-800 rounded-lg shadow-2xl overflow-hidden">
            <div className="p-4 bg-gray-900 flex justify-between items-center">
                <h2 className="text-lg font-semibold text-gray-200 truncate pr-4" title={videoFile.name}>{videoFile.name}</h2>
                <button onClick={onClear} className="p-1 rounded-full hover:bg-gray-700 transition-colors">
                    <CloseIcon className="w-6 h-6 text-gray-400"/>
                </button>
            </div>

            <div ref={videoContainerRef} className="relative aspect-video bg-black">
                {videoSrc && (
                    <video 
                        ref={videoRef}
                        src={videoSrc}
                        onLoadedMetadata={handleLoadedMetadata}
                        onTimeUpdate={handleTimeUpdate}
                        onPlay={() => setIsPlaying(true)}
                        onPause={() => setIsPlaying(false)}
                        className="w-full h-full"
                    />
                )}
            </div>

            <div className="p-4 space-y-4 bg-gray-800/50">
                {/* Main Seek Bar */}
                <div className="relative w-full pt-6">
                     {duration > 0 && (
                        <div 
                            className="absolute bg-gray-600 text-white text-xs font-mono py-1 px-2 rounded-md pointer-events-none"
                            style={{
                                left: `${(currentTime / duration) * 100}%`,
                                transform: 'translateX(-50%)',
                                top: 0,
                            }}
                            aria-hidden="true"
                        >
                            {formatTime(currentTime)}
                        </div>
                    )}
                    <input
                        type="range"
                        aria-label="Seek video"
                        min={0}
                        max={duration || 0}
                        value={currentTime}
                        step="0.01"
                        onChange={handleSeek}
                        className="w-full h-2 bg-gray-600 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                    />
                </div>
                 {/* Loop Controls */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <label htmlFor="loop-start-input" className="block text-sm font-medium text-gray-400 shrink-0">Loop Start:</label>
                             <input
                                id="loop-start-input"
                                type="text"
                                value={loopStartText}
                                onChange={handleLoopStartTextChange}
                                onBlur={handleLoopStartBlur}
                                onKeyDown={handleLoopStartKeyDown}
                                className="bg-gray-700 text-white rounded px-2 py-1 text-sm w-24 font-mono focus:outline-none focus:ring-2 focus:ring-green-500"
                                aria-label="Loop start time in MM:SS.ss or seconds"
                            />
                             <button
                                onClick={handleSetLoopStart}
                                title="Set loop start to current time"
                                className="text-gray-400 hover:text-green-400 transition-colors"
                                aria-label="Set loop start to current time"
                            >
                                <CaptureIcon className="w-5 h-5" />
                            </button>
                        </div>
                        <input
                            type="range"
                            aria-label="Set loop start time"
                            min={0}
                            max={duration || 0}
                            step="0.01"
                            value={loopStart}
                            onChange={handleLoopStartChange}
                            className="w-full h-2 bg-gray-600 rounded-lg appearance-none cursor-pointer accent-green-500"
                        />
                    </div>
                     <div>
                        <div className="flex items-center gap-2 mb-1">
                             <label htmlFor="loop-end-input" className="block text-sm font-medium text-gray-400 shrink-0">Loop End:</label>
                             <input
                                id="loop-end-input"
                                type="text"
                                value={loopEndText}
                                onChange={handleLoopEndTextChange}
                                onBlur={handleLoopEndBlur}
                                onKeyDown={handleLoopEndKeyDown}
                                className="bg-gray-700 text-white rounded px-2 py-1 text-sm w-24 font-mono focus:outline-none focus:ring-2 focus:ring-red-500"
                                aria-label="Loop end time in MM:SS.ss or seconds"
                            />
                            <button
                                onClick={handleSetLoopEnd}
                                title="Set loop end to current time"
                                className="text-gray-400 hover:text-red-400 transition-colors"
                                aria-label="Set loop end to current time"
                            >
                                <CaptureIcon className="w-5 h-5" />
                            </button>
                        </div>
                        <input
                            type="range"
                            aria-label="Set loop end time"
                            min={0}
                            max={duration || 0}
                            step="0.01"
                            value={loopEnd}
                            onChange={handleLoopEndChange}
                            className="w-full h-2 bg-gray-600 rounded-lg appearance-none cursor-pointer accent-red-500"
                        />
                    </div>
                </div>

                {/* Playback Controls */}
                <div className="flex items-center justify-between">
                    <button 
                        onClick={() => setIsPlaying(!isPlaying)}
                        className="p-3 bg-indigo-600 rounded-full hover:bg-indigo-500 transition-colors text-white focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 focus:ring-indigo-500"
                        aria-label={isPlaying ? 'Pause video' : 'Play video'}
                    >
                        {isPlaying ? <PauseIcon className="w-6 h-6"/> : <PlayIcon className="w-6 h-6"/>}
                    </button>
                    
                    <div className="text-gray-300 font-mono" aria-live="polite">
                        {formatTime(currentTime)} / {formatTime(duration)}
                    </div>
                    
                    <div className="flex items-center space-x-4">
                        <div className="flex items-center space-x-2">
                          <label htmlFor="speed-select" className="text-sm font-medium text-gray-400">Speed:</label>
                          <select
                              id="speed-select"
                              value={playbackRate} 
                              onChange={(e) => setPlaybackRate(parseFloat(e.target.value))}
                              className="bg-gray-700 text-white rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          >
                              {speedOptions.map(speed => (
                                  <option key={speed} value={speed}>{speed.toFixed(2)}x</option>
                              ))}
                          </select>
                        </div>
                        <button 
                          onClick={handleToggleFullscreen} 
                          className="text-gray-400 hover:text-white transition-colors"
                          aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                        >
                            {isFullscreen ? <ExitFullscreenIcon className="w-6 h-6" /> : <FullscreenIcon className="w-6 h-6" />}
                        </button>
                    </div>
                </div>
            </div>
            
            {/* Save Loop & Saved Loops Table */}
            <div className="p-4 border-t border-gray-700/50">
                <div className="flex justify-center mb-4">
                    <button
                        onClick={handleSaveLoop}
                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-500 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 focus:ring-blue-500"
                        aria-label="Save current loop"
                    >
                        <SaveIcon className="w-5 h-5" />
                        <span>Save Current Loop</span>
                    </button>
                </div>

                {savedLoops.length > 0 && (
                    <div className="mt-4">
                        <h3 className="text-lg font-semibold text-gray-300 mb-2 px-2">Saved Loops</h3>
                        <div className="max-h-60 overflow-y-auto bg-gray-900/50 rounded-lg">
                            <table className="w-full text-sm text-left text-gray-400">
                                <thead className="text-xs text-gray-300 uppercase bg-gray-700/50 sticky top-0">
                                    <tr>
                                        <th scope="col" className="px-4 py-2">Start Time</th>
                                        <th scope="col" className="px-4 py-2">End Time</th>
                                        <th scope="col" className="px-4 py-2 text-center">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {savedLoops.map((loop) => (
                                        <tr key={loop.id} className="border-b border-gray-700 hover:bg-gray-700/30">
                                            <td className="px-4 py-2 font-mono">{formatTime(loop.start)}</td>
                                            <td className="px-4 py-2 font-mono">{formatTime(loop.end)}</td>
                                            <td className="px-4 py-2">
                                                <div className="flex items-center justify-center gap-4">
                                                    <button 
                                                        onClick={() => handleApplyLoop(loop)} 
                                                        title="Apply this loop"
                                                        className="text-gray-400 hover:text-green-400 transition-colors"
                                                    >
                                                        <PlayIcon className="w-5 h-5" />
                                                    </button>
                                                    <button 
                                                        onClick={() => handleDeleteLoop(loop.id)}
                                                        title="Delete this loop"
                                                        className="text-gray-400 hover:text-red-400 transition-colors"
                                                    >
                                                        <TrashIcon className="w-5 h-5" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};


// --- Main App Component ---

function App() {
  const [videoFile, setVideoFile] = useState<File | null>(null);

  return (
    <main className="bg-gray-900 text-white min-h-screen flex flex-col items-center justify-center p-4 sm:p-6 md:p-8">
      <div className="w-full text-center mb-8">
        <h1 className="text-4xl sm:text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-500">
          Video Looper & Speed Tool
        </h1>
        <p className="text-gray-400 mt-2 max-w-2xl mx-auto">
          Upload a video to select a loop range, adjust playback speed, and analyze footage with precision.
        </p>
      </div>
      
      {videoFile ? (
        <VideoEditor videoFile={videoFile} onClear={() => setVideoFile(null)} />
      ) : (
        <VideoUpload onUpload={setVideoFile} />
      )}
    </main>
  );
}

export default App;