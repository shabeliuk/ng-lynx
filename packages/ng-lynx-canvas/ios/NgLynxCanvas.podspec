require 'json'

package = JSON.parse(File.read(File.join(__dir__, '..', 'package.json')))

# Lynx Autolink reads this name with a regular expression, so keep it a plain string.
Pod::Spec.new do |s|
  s.name = 'NgLynxCanvas'
  s.version = package['version']
  s.summary = 'A WebGL2 canvas for ng-lynx apps'
  s.homepage = package['homepage']
  s.license = { :type => 'Apache-2.0', :file => '../LICENSE' }
  s.author = 'ng-lynx'
  s.source = { :git => 'https://github.com/shabeliuk/ng-lynx.git', :tag => "v#{s.version}" }
  s.ios.deployment_target = '12.0'

  s.source_files = 'src/**/*.{h,m,inc}'
  s.frameworks = 'OpenGLES', 'QuartzCore', 'ImageIO', 'CoreGraphics', 'UIKit'
  s.requires_arc = true
  # OpenGL ES is deprecated on iOS since 12, and still there. Its warnings would drown the rest.
  s.compiler_flags = '-DGLES_SILENCE_DEPRECATION'
  s.dependency 'Lynx', '>= 4.0'
end
